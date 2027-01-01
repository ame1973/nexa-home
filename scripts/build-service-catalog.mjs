import assert from "node:assert/strict";
import { copyFile, lstat, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { sanitizeServiceSvg } from "./service-catalog-svg.mjs";

const root = resolve(import.meta.dirname, "..");
const locales = new Set([
  "en", "zh-Hant", "zh-Hans", "ja", "ko", "es", "fr", "de", "pt-BR", "ru", "ar", "hi",
]);
const categories = new Set([
  "presetHomeAutomation", "presetMediaServer", "presetPhotoLibrary", "presetCloudFiles",
  "presetNAS", "presetVirtualization", "presetContainerManagement", "presetMetricsDashboard",
  "presetAvailabilityMonitoring", "presetDNSFiltering", "presetGitHosting", "presetPasswordManager",
  "presetDocumentManagement", "presetFileSync", "presetRSSReader", "presetReverseProxy",
  "presetRecipeManager", "presetDatabaseManagement", "presetCollaboration", "presetNetworkManagement",
  "presetDownloadTools", "presetBackupRecovery", "presetGeneralSelfHosted",
]);
const curatedDescriptions = new Set([
  "serviceDescHomeAssistant", "serviceDescJellyfin", "serviceDescImmich", "serviceDescNextcloud",
  "serviceDescTrueNAS", "serviceDescProxmox", "serviceDescPortainer", "serviceDescGrafana",
  "serviceDescUptimeKuma", "serviceDescAdGuardHome", "serviceDescPiHole", "serviceDescGitea",
  "serviceDescVaultwarden", "serviceDescSyncthing", "serviceDescFreshRSS", "serviceDescFrigate",
  "serviceDescPaperless", "serviceDescAudiobookshelf", "serviceDescMealie", "serviceDescForgejo",
  "serviceDescNginxProxyManager", "serviceDescHomebridge",
]);
const safeText = (value) =>
  typeof value === "string" && value.length <= 240 && !/[\u0000-\u001f\u007f]/u.test(value);
const readRegularFile = async (file) => {
  const stat = await lstat(file);
  assert.ok(stat.isFile() && !stat.isSymbolicLink(), `Expected regular file: ${file}`);
  return readFile(file);
};

export async function buildServiceCatalog(projectRoot = root, { minimumEntries = 650 } = {}) {
  const serviceRoot = join(projectRoot, "apps/web/service-catalog");
  const publicCatalogRoot = join(projectRoot, "apps/web/public/service-catalog");
  const catalogOutput = join(projectRoot, "apps/web/src/lib/service-catalog.json");
  const logoOutput = join(projectRoot, "apps/web/src/lib/catalog-logos.json");
  const iconOutput = join(projectRoot, "api/service_catalog_icons.json");
  const folders = await readdir(serviceRoot, { withFileTypes: true });
  const records = [];
  const ids = new Set();

  for (const entry of folders.filter((item) => item.isDirectory()).sort((a, b) => a.name.localeCompare(b.name, "en"))) {
    const id = entry.name;
    assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, `Invalid service folder: ${id}`);
    assert.ok(!ids.has(id), `Duplicate service ID: ${id}`);
    ids.add(id);
    const folder = join(serviceRoot, id);
    const metadata = JSON.parse(await readRegularFile(join(folder, "metadata.json")));
    assert.equal(metadata.id, id, `${id}: metadata ID must match its folder`);
    assert.ok(safeText(metadata.name) && metadata.name.trim(), `${id}: invalid service name`);
    assert.ok(safeText(metadata.website), `${id}: invalid service website`);
    const website = new URL(metadata.website);
    assert.ok(["http:", "https:"].includes(website.protocol) && website.hostname && !website.username && !website.password, `${id}: unsafe service website`);
    assert.ok(safeText(metadata.license), `${id}: invalid license metadata`);
    assert.ok(["open-source", "commercial", "unverified"].includes(metadata.licenseKind), `${id}: invalid license classification`);
    assert.ok(categories.has(metadata.descriptionKey) || curatedDescriptions.has(metadata.descriptionKey), `${id}: unknown localized description key`);
    assert.equal(typeof metadata.deprecated, "boolean", `${id}: deprecated flag is required`);
    if (metadata.descriptionSource !== undefined)
      assert.ok(["curated", "official-website", "service-manifest"].includes(metadata.descriptionSource), `${id}: invalid description source`);
    if (metadata.descriptionSourceUrl !== undefined) {
      assert.ok(safeText(metadata.descriptionSourceUrl), `${id}: invalid description source URL`);
      const sourceURL = new URL(metadata.descriptionSourceUrl);
      assert.ok(["http:", "https:"].includes(sourceURL.protocol) && sourceURL.hostname, `${id}: unsafe description source URL`);
    }
    if (metadata.descriptionCheckedOn !== undefined)
      assert.match(metadata.descriptionCheckedOn, /^\d{4}-\d{2}-\d{2}$/, `${id}: invalid description review date`);
    if (metadata.descriptionCheckError !== undefined)
      assert.ok(safeText(metadata.descriptionCheckError), `${id}: invalid description check note`);
    let logo = null;
    if (metadata.logo !== null) {
      assert.match(metadata.logo, /^logo\.(?:png|svg)$/, `${id}: logo must be a local PNG, SVG, or null`);
      const logoPath = join(folder, metadata.logo);
      const logoBytes = await readRegularFile(logoPath);
      const extension = metadata.logo.slice(metadata.logo.lastIndexOf(".") + 1);
      if (extension === "png") {
        assert.ok(logoBytes.length >= 24 && logoBytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), `${id}: invalid PNG`);
        const width = logoBytes.readUInt32BE(16);
        const height = logoBytes.readUInt32BE(20);
        assert.ok(width > 0 && height > 0 && width <= 512 && height <= 512, `${id}: PNG dimensions exceed the icon limit`);
      } else {
        const svg = logoBytes.toString("utf8");
        assert.equal(sanitizeServiceSvg(svg, id), svg, `${id}: SVG must already be sanitized before packaging`);
      }
      logo = metadata.logo;
      await mkdir(join(publicCatalogRoot, id), { recursive: true });
      await copyFile(logoPath, join(publicCatalogRoot, id, metadata.logo));
    }

    const descriptions = {};
    const localeFolder = join(folder, "locales");
    let localeEntries = [];
    try {
      localeEntries = await readdir(localeFolder, { withFileTypes: true });
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    for (const localeEntry of localeEntries) {
      if (!localeEntry.isFile() || !localeEntry.name.endsWith(".json")) continue;
      const locale = localeEntry.name.slice(0, -5);
      assert.ok(locales.has(locale), `${id}: unsupported locale ${locale}`);
      const localized = JSON.parse(await readRegularFile(join(localeFolder, localeEntry.name)));
      assert.ok(Array.isArray(Object.keys(localized)) && Object.hasOwn(localized, "description"), `${id}/${locale}: description is required`);
      assert.ok(Object.keys(localized).every((key) => key === "description" || key === "translation"), `${id}/${locale}: unknown translation metadata`);
      if (localized.translation !== undefined)
        assert.equal(localized.translation, "machine-translated", `${id}/${locale}: unknown translation status`);
      assert.ok(safeText(localized.description) && localized.description.trim(), `${id}/${locale}: invalid description`);
      descriptions[locale] = localized.description;
    }
    assert.equal(Object.keys(descriptions).length, locales.size, `${id}: every service must include all supported locale descriptions`);
    for (const locale of locales) assert.ok(descriptions[locale], `${id}: missing ${locale} description`);
    assert.ok(
      !/from wikipedia|free encyclopedia|skip to content|toggle navigation|redirecting to|\bloading\s*\.|contribute to .+ development by creating an account on github/i.test(descriptions.en),
      `${id}: English description contains page chrome or source-site boilerplate`,
    );
    if (curatedDescriptions.has(metadata.descriptionKey)) {
      assert.equal(Object.keys(descriptions).length, locales.size, `${id}: app-specific descriptions must cover every locale`);
      for (const locale of locales) assert.ok(descriptions[locale], `${id}: missing ${locale} description`);
    }

    records.push({
      id,
      name: metadata.name,
      description: metadata.descriptionKey,
      descriptions,
      website: metadata.website,
      license: metadata.license,
      licenseKind: metadata.licenseKind,
      icon: `catalog-${id}`,
      iconFile: metadata.logo,
      deprecated: metadata.deprecated,
    });
  }
  assert.ok(records.length >= minimumEntries, `Catalog has only ${records.length} service folders`);
  const logoIDs = records.map((record) => record.icon).sort();
  await mkdir(dirname(catalogOutput), { recursive: true });
  await mkdir(dirname(iconOutput), { recursive: true });
  await writeFile(catalogOutput, `${JSON.stringify({ apps: records }, null, 2)}\n`);
  // Keep shared metadata and each language independently lazy in the browser.
  const split = join(dirname(catalogOutput), "catalog-data");
  await mkdir(split, { recursive: true });
  await writeFile(join(split, "presets.json"), JSON.stringify(records.map(({ descriptions, ...preset }) => preset)));
  for (const locale of locales) {
    const translations = Object.fromEntries(records.map(({ id, descriptions }) => [id, descriptions[locale] ?? descriptions.en]));
    await writeFile(join(split, locale + ".json"), JSON.stringify(translations));
  }
  await writeFile(logoOutput, `${JSON.stringify(Object.fromEntries(records.map(({ id, iconFile }) => [id, iconFile])), null, 2)}\n`);
  await writeFile(iconOutput, `${JSON.stringify(logoIDs, null, 2)}\n`);
  return { count: records.length, appSpecific: records.filter((record) => curatedDescriptions.has(record.description)).length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = await buildServiceCatalog();
  console.log(`Merged ${result.count} service folders, including ${result.appSpecific} entries with curated descriptions.`);
}
