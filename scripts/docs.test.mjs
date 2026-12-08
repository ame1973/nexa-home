import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import test from "node:test";

const translations = [
  ["readme.md", "readme.zh-Hant.md"],
  ["readme.md", "readme.zh-Hans.md"],
  ["readme.md", "readme.ja.md"],
  ["SECURITY.md", "SECURITY.zh-Hant.md"],
  ["CHANGELOG.md", "CHANGELOG.zh-Hant.md"],
  ["docs/deployment.md", "docs/zh-Hant/deployment.md"],
  ["docs/backup-and-recovery.md", "docs/zh-Hant/backup-and-recovery.md"],
  ["docs/themes.md", "docs/zh-Hant/themes.md"],
  ["docs/user-guide.md", "docs/zh-Hant/user-guide.md"],
  ["docs/development.md", "docs/zh-Hant/development.md"],
  ["docs/release-notes-1.0.0.md", "docs/zh-Hant/release-notes-1.0.0.md"],
  ["licenses/readme.md", "licenses/readme.zh-Hant.md"],
];
const documents = [...new Set(translations.flat())];

function operationalExamples(source) {
  return [
    ...source.matchAll(
      /^[ \t]*```(sh|yaml|dotenv|json|css)\n([\s\S]*?)^[ \t]*```/gm,
    ),
  ].map(([, language, body]) => ({ language, body: body.trim() }));
}

test("product documentation links resolve and shell examples parse without execution", (t) => {
  const root = resolve(".");
  let links = 0;
  let scripts = 0;
  for (const name of documents) {
    const file = resolve(name);
    const source = readFileSync(file, "utf8");
    for (const [, target] of source.matchAll(/\]\(([^\s)]+)\)/g)) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("#"))
        continue;
      const path = resolve(
        dirname(file),
        decodeURIComponent(target.split("#")[0]),
      );
      assert.ok(
        path.startsWith(root + sep),
        `${name}: link leaves the source tree`,
      );
      assert.ok(existsSync(path), `${name}: missing local link ${target}`);
      links++;
    }
    for (const { language, body } of operationalExamples(source)) {
      if (language === "json")
        assert.doesNotThrow(
          () => JSON.parse(body),
          `${name}: JSON example syntax`,
        );
      if (language !== "sh") continue;
      const parsed = spawnSync("sh", ["-n"], { input: body, encoding: "utf8" });
      assert.equal(parsed.status, 0, `${name}: shell example syntax`);
      scripts++;
    }
  }
  assert.ok(
    links > 0 && scripts > 0,
    "The check must exercise links and shell examples",
  );
  t.diagnostic(
    `${documents.length} product documents, ${links} local links and ${scripts} non-executed shell examples checked.`,
  );
});

test("Each README links to all other README languages", () => {
  const readmes = [
    "readme.md",
    "readme.zh-Hant.md",
    "readme.zh-Hans.md",
    "readme.ja.md",
  ];
  for (const name of readmes) {
    const source = readFileSync(name, "utf8");
    for (const other of readmes.filter((file) => file !== name))
      assert.ok(source.includes(`](${other})`), `${name}: missing ${other}`);
  }
});

test("Each README links to its localized custom-domain website", () => {
  for (const [name, path] of [
    ["readme.md", ""],
    ["readme.zh-Hant.md", "zh-Hant.html"],
    ["readme.zh-Hans.md", "zh-Hans.html"],
    ["readme.ja.md", "ja.html"],
  ]) {
    const source = readFileSync(name, "utf8");
    assert.ok(
      source.includes(`](https://nexa.huanxiang.io/${path})`),
      `${name}: missing localized website link`,
    );
  }
});

test("Each README identifies the published 1.5.0 release and image", () => {
  for (const name of [
    "readme.md",
    "readme.zh-Hant.md",
    "readme.zh-Hans.md",
    "readme.ja.md",
  ]) {
    const source = readFileSync(name, "utf8");
    assert.ok(
      source.includes(
        "https://github.com/ame1973/nexa-home/releases/tag/v1.5.0",
      ),
      `${name}: missing release link`,
    );
    assert.ok(
      source.includes("ghcr.io/ame1973/nexa-home:1.5.0"),
      `${name}: missing version-pinned image`,
    );
  }
});

test("Deployment examples select the published 1.5.0 release", () => {
  for (const name of ["docs/deployment.md", "docs/zh-Hant/deployment.md"]) {
    const source = readFileSync(name, "utf8");
    assert.ok(source.includes("ghcr.io/ame1973/nexa-home:1.5.0"), name);
    assert.match(source, /^VERSION=1\.5\.0$/m, name);
  }
});

test("The supplied logo is used consistently across READMEs and SVG icons", () => {
  const original = readFileSync("site/images/nexa-home-logo.svg", "utf8");
  const icon = original.replace(
    'width="1024" height="1024" viewBox="0 0 1024 1024"',
    'viewBox="180 200 660 660"',
  );
  assert.notEqual(icon, original, "The icon viewBox must crop the logo");
  assert.equal(readFileSync("site/icon.svg", "utf8"), icon);
  assert.equal(readFileSync("apps/web/public/favicon.svg", "utf8"), icon);
  for (const name of [
    "readme.md",
    "readme.zh-Hant.md",
    "readme.zh-Hans.md",
    "readme.ja.md",
  ]) {
    const source = readFileSync(name, "utf8");
    const logo = source.indexOf('src="site/images/nexa-home-logo.svg"');
    assert.ok(logo >= 0 && logo < source.indexOf("# Nexa Home"), name);
  }
});

test("Website guide links point to files in this repository", () => {
  const prefix = "https://github.com/ame1973/nexa-home/blob/master/";
  for (const name of [
    "index.html",
    "zh-Hant.html",
    "zh-Hans.html",
    "ja.html",
  ]) {
    const source = readFileSync(`site/${name}`, "utf8");
    const links = [...source.matchAll(/href="([^"]+)"/g)]
      .map(([, target]) => target)
      .filter((target) => target.startsWith(prefix));
    assert.ok(links.length >= 6, `${name}: expected documentation links`);
    for (const target of links) {
      const path = decodeURIComponent(
        target.slice(prefix.length).split("#")[0],
      );
      assert.ok(existsSync(path), `${name}: missing guide ${path}`);
    }
  }
});

test("Each README displays its own localized app screenshots", () => {
  for (const [name, locale] of [
    ["readme.md", "en"],
    ["readme.zh-Hant.md", "zh-Hant"],
    ["readme.zh-Hans.md", "zh-Hans"],
    ["readme.ja.md", "ja"],
  ]) {
    const source = readFileSync(name, "utf8");
    const images = [...source.matchAll(/!\[([^\]]+)\]\(([^)]+)\)/g)];
    for (const image of ["home", "management", "home-mobile"]) {
      const path = `site/images/${image}-${locale}.png`;
      assert.ok(
        images.some(([, alt, target]) => alt.trim() && target === path),
        `${name}: missing accessible screenshot ${path}`,
      );
    }
  }
});

test("READMEs focus on product usage rather than release operations", () => {
  for (const name of [
    "readme.md",
    "readme.zh-Hant.md",
    "readme.zh-Hans.md",
    "readme.ja.md",
  ]) {
    const source = readFileSync(name, "utf8");
    assert.doesNotMatch(source, /docs\/(?:zh-Hant\/)?releases\.md/);
  }
});

test("Changelog versions and published dates match in both languages", () => {
  const entries = (name) =>
    [
      ...readFileSync(name, "utf8").matchAll(
        /^## (\d+\.\d+\.\d+) — (\d{4}-\d{2}-\d{2})$/gm,
      ),
    ].map(([, version, date]) => [version, date]);
  const english = entries("CHANGELOG.md");
  assert.deepEqual(entries("CHANGELOG.zh-Hant.md"), english);
  const known = [
    ["1.5.0", "2026-12-08"],
    ["1.4.0", "2026-12-07"],
    ["1.3.0", "2026-11-16"],
    ["1.2.0", "2026-11-11"],
    ["1.1.0", "2026-11-09"],
    ["1.0.1", "2026-11-06"],
    ["1.0.0", "2026-11-05"],
  ];
  assert.deepEqual(
    english.filter(([version]) => known.some(([name]) => name === version)),
    known,
  );
});

test("Published release documentation sync is not listed as unreleased", () => {
  for (const [name, heading, bookkeeping, example] of [
    [
      "CHANGELOG.md",
      "## Unreleased",
      /(?:README|website|changelog).*(?:reflect|sync|align).*(?:v?\d+\.\d+\.\d+|published)/i,
      "Updated the READMEs to reflect the published 1.6.0 release.",
    ],
    [
      "CHANGELOG.zh-Hant.md",
      "## 尚未發行",
      /(?:README|介紹網站|更新紀錄|文件).*(?:反映|同步).*(?:已發布|已發佈|v?\d+\.\d+\.\d+)/i,
      "更新 README 以反映已發布的 1.6.0 版本。",
    ],
  ]) {
    assert.match(example, bookkeeping);
    const source = readFileSync(name, "utf8");
    const start = source.indexOf(`${heading}\n`);
    if (start === -1) continue;
    const end = source.indexOf("\n## ", start + heading.length);
    const unreleased = source.slice(start, end === -1 ? undefined : end);
    assert.doesNotMatch(unreleased, bookkeeping, name);
  }
});

test("Translated documents retain language navigation, sections and exact operational examples", () => {
  for (const [english, translated] of translations) {
    const original = readFileSync(english, "utf8");
    const localized = readFileSync(translated, "utf8");
    const forward = relative(dirname(english), translated).split(sep).join("/");
    const backward = relative(dirname(translated), english)
      .split(sep)
      .join("/");
    assert.ok(
      original.includes(`](${forward})`),
      `${english}: missing translation link`,
    );
    assert.ok(
      localized.includes(`](${backward})`),
      `${translated}: missing English link`,
    );
    assert.equal(
      (localized.match(/^#{1,6} /gm) || []).length,
      (original.match(/^#{1,6} /gm) || []).length,
      `${translated}: translated section structure`,
    );
    assert.deepEqual(
      operationalExamples(localized),
      operationalExamples(original),
      `${translated}: commands and configuration must remain identical to English`,
    );
  }
});
