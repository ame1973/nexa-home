import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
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

test("Every quick start uses the current published image with isolated Docker settings", () => {
  const image = "ghcr.io/ame1973/nexa-home:latest";
  const original = operationalExamples(readFileSync("readme.md", "utf8"))[0];
  assert.ok(
    original.body.startsWith(
      `docker pull ${image} &&\ndocker network create nexa-home-net &&\ndocker run --pull never `,
    ),
  );
  assert.ok(original.body.endsWith(image));
  for (const required of [
    "--network nexa-home-net",
    "--publish 127.0.0.1:8080:8080",
    "--env NEXA_PUBLIC_ORIGIN=http://127.0.0.1:8080",
    "--env NEXA_ALLOW_HTTP_COOKIE=true",
    "--volume nexa-home-data:/data",
    "--read-only",
    "--tmpfs /tmp:rw,size=16m,noexec,nosuid,nodev,mode=1777",
    "--cap-drop ALL",
    "--security-opt no-new-privileges",
    "--pids-limit 128",
    "--memory 512m",
    "--stop-timeout 40",
    "--log-driver json-file",
    "--log-opt max-size=10m",
    "--log-opt max-file=3",
  ])
    assert.ok(original.body.includes(required), required);
  for (const name of [
    "readme.md",
    "readme.zh-Hant.md",
    "readme.zh-Hans.md",
    "readme.ja.md",
  ]) {
    const source = readFileSync(name, "utf8");
    assert.ok(
      source.includes("https://github.com/ame1973/nexa-home/releases/latest"),
      `${name}: missing current release link`,
    );
    assert.deepEqual(operationalExamples(source)[0], original, name);
    assert.doesNotMatch(source, /ghcr\.io\/ame1973\/nexa-home:v?\d+\.\d+\.\d+/);
  }
  for (const name of ["docs/deployment.md", "docs/zh-Hant/deployment.md"])
    assert.deepEqual(
      operationalExamples(readFileSync(name, "utf8"))[0],
      original,
      name,
    );
  for (const name of [
    "index.html",
    "zh-Hant.html",
    "zh-Hans.html",
    "ja.html",
  ]) {
    const source = readFileSync(`site/${name}`, "utf8");
    const commands = source.match(
      /<pre\s+tabindex="0"\s*><code>([\s\S]*?)<\/code><\/pre>/,
    );
    assert.equal(commands?.[1].replaceAll("&amp;", "&"), original.body, name);
    assert.doesNotMatch(source, /(?<![\d.])v?\d+\.\d+\.\d+(?![\d.])/, name);
  }
});

test("Docker backups record and restore the exact image instead of floating latest", () => {
  for (const name of [
    "docs/backup-and-recovery.md",
    "docs/zh-Hant/backup-and-recovery.md",
  ]) {
    const examples = operationalExamples(readFileSync(name, "utf8"));
    const backup = examples.find(({ body }) =>
      body.includes("docker stop nexa-home"),
    );
    const restore = examples.find(({ body }) =>
      body.includes("recovery_doctor="),
    );
    assert.ok(
      backup?.body.includes("docker inspect --format '{{.Image}}' nexa-home"),
    );
    assert.ok(backup?.body.includes("sha256sum data.tar image-id.txt"));
    assert.ok(
      restore?.body.includes('IFS= read -r image < "$backup_dir/image-id.txt"'),
    );
    assert.ok(restore?.body.includes("docker create --pull never"));
    assert.doesNotMatch(restore.body, /\blatest\b/);
  }
});

test("Docker quick start, backup and recovery examples run against an isolated stub", () => {
  const directory = mkdtempSync(join(tmpdir(), "nexa-doc-example-"));
  try {
    const bin = join(directory, "bin");
    const log = join(directory, "docker.log");
    const archive = join(directory, "expected-archive");
    const image = `sha256:${"a".repeat(64)}`;
    mkdirSync(bin);
    writeFileSync(archive, "synthetic archive\n");
    writeFileSync(
      join(bin, "docker"),
      `#!/bin/sh
set -eu
printf '%s\n' "$*" >> "$NEXA_DOCKER_LOG"
case "$1:$2" in
  stop:*|start:*) ;;
  pull:*) test "$NEXA_FAIL_PULL" != 1 ;;
  network:create) test "$NEXA_FAIL_NETWORK" != 1 ;;
  run:--pull) test "$3" = never ;;
  inspect:--format)
    case "$3" in
      '{{.State.ExitCode}}') printf '0\n' ;;
      '{{.Image}}') printf '%s\n' "$NEXA_EXPECTED_IMAGE" ;;
      *) exit 1 ;;
    esac ;;
  image:inspect) test "$3" = "$NEXA_EXPECTED_IMAGE" ;;
  volume:inspect) exit 1 ;;
  create:--pull)
    case "$*" in *"$NEXA_EXPECTED_IMAGE doctor") ;; *) exit 1 ;; esac ;;
  cp:--archive)
    if [ "$3" = '-' ]; then cmp - "$NEXA_EXPECTED_ARCHIVE"; else printf 'synthetic archive\n'; fi ;;
  *) exit 1 ;;
esac
`,
      { mode: 0o700 },
    );
    const env = {
      ...process.env,
      HOME: directory,
      PATH: `${bin}:${process.env.PATH}`,
      NEXA_DOCKER_LOG: log,
      NEXA_EXPECTED_IMAGE: image,
      NEXA_EXPECTED_ARCHIVE: archive,
      NEXA_FAIL_PULL: "0",
      NEXA_FAIL_NETWORK: "0",
    };
    const run = (script, extra = {}) =>
      spawnSync("sh", ["-c", script], {
        env: { ...env, ...extra },
        encoding: "utf8",
      });
    const quickStart = operationalExamples(readFileSync("readme.md", "utf8"))[0]
      .body;
    const pulled = run(quickStart);
    assert.equal(pulled.status, 0, "the quick start succeeds with the stub");
    writeFileSync(log, "");
    const failedPull = run(quickStart, { NEXA_FAIL_PULL: "1" });
    assert.notEqual(failedPull.status, 0, "a failed pull aborts startup");
    assert.doesNotMatch(readFileSync(log, "utf8"), /^(?:network create|run )/m);
    writeFileSync(log, "");
    const failedNetwork = run(quickStart, { NEXA_FAIL_NETWORK: "1" });
    assert.notEqual(
      failedNetwork.status,
      0,
      "a failed network creation aborts startup",
    );
    assert.doesNotMatch(readFileSync(log, "utf8"), /^run /m);
    const update = operationalExamples(
      readFileSync("docs/deployment.md", "utf8"),
    ).find(({ body }) => body.includes("docker rename nexa-home"));
    assert.ok(update);
    writeFileSync(log, "");
    const failedUpdatePull = run(update.body, { NEXA_FAIL_PULL: "1" });
    assert.notEqual(failedUpdatePull.status, 0);
    assert.doesNotMatch(readFileSync(log, "utf8"), /^(?:stop|rename) /m);

    const blocks = operationalExamples(
      readFileSync("docs/backup-and-recovery.md", "utf8"),
    );
    const backup = blocks.find(({ body }) =>
      body.includes("docker stop nexa-home"),
    );
    const restore = blocks.find(({ body }) =>
      body.includes("recovery_doctor="),
    );
    const start = blocks.find(({ body }) =>
      body.includes(
        'docker run --pull never --detach --name "${recovery_volume}-app"',
      ),
    );
    assert.ok(backup && restore && start);
    const created = run(backup.body);
    assert.equal(
      created.status,
      0,
      "the backup example succeeds with the stub",
    );
    const backupDir = /^Private backup directory: (.+)$/m.exec(
      created.stdout,
    )?.[1];
    assert.ok(backupDir?.startsWith(`${directory}${sep}`));
    assert.equal(
      readFileSync(join(backupDir, "image-id.txt"), "utf8").trim(),
      image,
    );
    const restoreScript = restore.body.replace(
      "backup_dir=/absolute/private/backup-directory",
      'backup_dir="$NEXA_BACKUP_DIR"',
    );
    assert.notEqual(restoreScript, restore.body);
    const recovered = run(`${restoreScript}\n${start.body}`, {
      NEXA_BACKUP_DIR: backupDir,
    });
    assert.equal(
      recovered.status,
      0,
      "the recovery example uses the saved image",
    );
    assert.ok(readFileSync(log, "utf8").includes(`image inspect ${image}`));

    writeFileSync(
      join(backupDir, "image-id.txt"),
      `sha256:${"b".repeat(64)}\n`,
    );
    writeFileSync(log, "");
    const tampered = run(restoreScript, { NEXA_BACKUP_DIR: backupDir });
    assert.notEqual(
      tampered.status,
      0,
      "a changed image ID fails checksum validation",
    );
    assert.equal(
      readFileSync(log, "utf8"),
      "",
      "a changed backup fails before Docker runs",
    );
  } finally {
    rmSync(directory, { recursive: true, force: true });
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
