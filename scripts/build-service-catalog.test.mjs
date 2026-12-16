import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { buildServiceCatalog } from "./build-service-catalog.mjs";

const png = Buffer.alloc(24);
png.set([137, 80, 78, 71, 13, 10, 26, 10]);
png.writeUInt32BE(64, 16);
png.writeUInt32BE(64, 20);

async function fixture(t, { logo = png, metadata = {} } = {}) {
  const root = await mkdtemp(join(tmpdir(), "service-catalog-build-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const folder = join(root, "apps/web/service-catalog/example-app");
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, "metadata.json"), JSON.stringify({
    id: "example-app",
    name: "Example App",
    website: "https://example.invalid/",
    license: "MIT License",
    licenseKind: "open-source",
    descriptionKey: "presetMediaServer",
    logo: "logo.png",
    deprecated: false,
    ...metadata,
  }));
  if (logo) await writeFile(join(folder, metadata.logo ?? "logo.png"), logo);
  const localeFolder = join(folder, "locales");
  await mkdir(localeFolder, { recursive: true });
  for (const locale of ["en", "zh-Hant", "zh-Hans", "ja", "ko", "es", "fr", "de", "pt-BR", "ru", "ar", "hi"])
    await writeFile(join(localeFolder, `${locale}.json`), JSON.stringify({ description: `Fallback ${locale}` }));
  return root;
}

test("builds merged browser and API indexes from per-service folders", async (t) => {
  const root = await fixture(t);
  const result = await buildServiceCatalog(root, { minimumEntries: 1 });
  assert.deepEqual(result, { count: 1, appSpecific: 0 });
  const merged = JSON.parse(await readFile(join(root, "apps/web/src/lib/service-catalog.json"), "utf8"));
  const icons = JSON.parse(await readFile(join(root, "api/service_catalog_icons.json"), "utf8"));
  const logos = JSON.parse(await readFile(join(root, "apps/web/src/lib/catalog-logos.json"), "utf8"));
  assert.deepEqual(merged.apps, [{
    id: "example-app",
    name: "Example App",
    description: "presetMediaServer",
    descriptions: Object.fromEntries(["en", "zh-Hant", "zh-Hans", "ja", "ko", "es", "fr", "de", "pt-BR", "ru", "ar", "hi"].map((locale) => [locale, `Fallback ${locale}`])),
    website: "https://example.invalid/",
    license: "MIT License",
    licenseKind: "open-source",
    icon: "catalog-example-app",
    iconFile: "logo.png",
    deprecated: false,
  }]);
  assert.deepEqual(icons, ["catalog-example-app"]);
  assert.deepEqual(logos, { "example-app": "logo.png" });
  assert.deepEqual(await readFile(join(root, "apps/web/public/service-catalog/example-app/logo.png")), png);
  await assert.rejects(readFile(join(root, "apps/web/public/service-catalog/example-app/metadata.json")), { code: "ENOENT" });
});

test("indexes entries without logos for the existing fallback", async (t) => {
  const root = await fixture(t, { logo: null, metadata: { logo: null } });
  await buildServiceCatalog(root, { minimumEntries: 1 });
  const logos = JSON.parse(await readFile(join(root, "apps/web/src/lib/catalog-logos.json"), "utf8"));
  assert.deepEqual(logos, { "example-app": null });
});

test("app-specific descriptions are read from each service's locale files", async (t) => {
  const root = await fixture(t, {
    metadata: { descriptionKey: "serviceDescJellyfin" },
  });
  const localeFolder = join(root, "apps/web/service-catalog/example-app/locales");
  for (const locale of ["en", "zh-Hant", "zh-Hans", "ja", "ko", "es", "fr", "de", "pt-BR", "ru", "ar", "hi"])
    await writeFile(join(localeFolder, `${locale}.json`), JSON.stringify({ description: `Description ${locale}` }));
  const result = await buildServiceCatalog(root, { minimumEntries: 1 });
  assert.equal(result.appSpecific, 1);
  const merged = JSON.parse(await readFile(join(root, "apps/web/src/lib/service-catalog.json"), "utf8"));
  assert.equal(merged.apps[0].descriptions["zh-Hant"], "Description zh-Hant");
});

test("rejects missing localized description files and invalid logos", async (t) => {
  const missingLocale = await fixture(t, { metadata: { descriptionKey: "serviceDescJellyfin" } });
  await rm(join(missingLocale, "apps/web/service-catalog/example-app/locales/hi.json"));
  await assert.rejects(
    buildServiceCatalog(missingLocale, { minimumEntries: 1 }),
    /every service must include all supported locale descriptions/,
  );
  const badLogo = await fixture(t, { logo: Buffer.from("not a png") });
  await assert.rejects(buildServiceCatalog(badLogo, { minimumEntries: 1 }), /invalid PNG/);
});


test("rejects scraped navigation and encyclopedia boilerplate in English descriptions", async (t) => {
  const root = await fixture(t);
  const english = join(root, "apps/web/service-catalog/example-app/locales/en.json");
  await writeFile(english, JSON.stringify({ description: ". . . From Wikipedia, the free encyclopedia." }));
  await assert.rejects(
    buildServiceCatalog(root, { minimumEntries: 1 }),
    /English description contains page chrome or source-site boilerplate/,
  );
});

test("accepts machine-translation provenance without exposing it in the catalog", async (t) => {
  const root = await fixture(t);
  const french = join(root, "apps/web/service-catalog/example-app/locales/fr.json");
  await writeFile(french, JSON.stringify({
    description: "Description traduite",
    translation: "machine-translated",
  }));
  await buildServiceCatalog(root, { minimumEntries: 1 });
  const merged = JSON.parse(await readFile(join(root, "apps/web/src/lib/service-catalog.json"), "utf8"));
  assert.equal(merged.apps[0].descriptions.fr, "Description traduite");
  assert.equal(Object.hasOwn(merged.apps[0], "translation"), false);

  await writeFile(french, JSON.stringify({ description: "Description", translation: "unknown" }));
  await assert.rejects(buildServiceCatalog(root, { minimumEntries: 1 }), /unknown translation status/);
});
