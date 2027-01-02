import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import test from "node:test";

const languages = ["zh-Hant", "zh-Hans", "ja"];
const guides = [
  "deployment",
  "backup-and-recovery",
  "themes",
  "user-guide",
  "service-catalog",
  "development",
  "release-notes-1.0.0",
];
const documentGroups = [
  ...["readme", "SECURITY", "CHANGELOG", "licenses/readme"].map((name) => [
    `${name}.md`,
    ...languages.map((locale) => `${name}.${locale}.md`),
  ]),
  ...guides.map((name) => [
    `docs/${name}.md`,
    ...languages.map((locale) => `docs/${locale}/${name}.md`),
  ]),
];
const documents = documentGroups.flat();
const deploymentGuides = documents.filter((name) =>
  name.endsWith("/deployment.md"),
);
const backupGuides = documents.filter((name) =>
  name.endsWith("/backup-and-recovery.md"),
);

function checkShellSyntax(body) {
  return spawnSync("sh", ["-n"], { input: body, encoding: "utf8" });
}

function operationalExamples(source) {
  return [
    ...source.matchAll(
      /^[ \t]*```(sh|yaml|dotenv|json|css|csv)\n([\s\S]*?)^[ \t]*```/gm,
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
      const parsed = checkShellSyntax(body);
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

test("shell syntax validation does not execute commands", () => {
  const parsed = checkShellSyntax("exit 42\n");
  assert.equal(
    parsed.status,
    0,
    "Valid shell must be parsed without executing exit",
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

test("Every quick start uses a short loopback-only local-mode command", () => {
  const image = "ghcr.io/ame1973/nexa-home:latest";
  const original = operationalExamples(readFileSync("readme.md", "utf8"))[0];
  assert.equal(
    original.body,
    [
      "docker run -d --pull always \\",
      "  --name nexa-home \\",
      "  -p 127.0.0.1:8080:8080 \\",
      "  -v nexa-home-data:/data \\",
      `  ${image} \\`,
      "  serve-local",
    ].join("\n"),
  );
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
  let hardenedOriginal;
  for (const name of deploymentGuides) {
    const examples = operationalExamples(readFileSync(name, "utf8"));
    assert.deepEqual(examples[0], original, name);
    const hardened = examples.find(({ body }) =>
      body.includes("docker network create nexa-home-net &&"),
    );
    assert.ok(hardened, `${name}: missing hardened alternative`);
    assert.ok(
      hardened.body.startsWith(
        `docker pull ${image} &&\ndocker network create nexa-home-net &&\ndocker run --pull never `,
      ),
      `${name}: hardened pull and network must precede startup`,
    );
    assert.ok(hardened.body.endsWith(image));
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
      "--restart unless-stopped",
      "--stop-timeout 40",
      "--log-driver json-file",
      "--log-opt max-size=10m",
      "--log-opt max-file=3",
    ]) assert.ok(hardened.body.includes(required), `${name}: ${required}`);
    if (hardenedOriginal) assert.deepEqual(hardened, hardenedOriginal, name);
    hardenedOriginal = hardened;
    const update = examples.find(({ body }) =>
      body.includes("docker rename nexa-home"),
    );
    assert.equal(
      update?.body,
      [
        `docker pull ${image} &&`,
        "docker stop --time 40 nexa-home &&",
        "docker rename nexa-home nexa-home-previous",
      ].join("\n"),
      `${name}: failed pulls must not stop the existing container`,
    );
  }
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

test("Deployment guides explain the Docker run safety and operational options", () => {
  for (const [name, heading] of [
    ["docs/deployment.md", "## Docker run options"],
    ["docs/zh-Hant/deployment.md", "## Docker run 設定詳解"],
    ["docs/zh-Hans/deployment.md", "## Docker run 设置详解"],
    ["docs/ja/deployment.md", "## Docker run の設定"],
  ]) {
    const source = readFileSync(name, "utf8");
    const section = source.split(heading)[1]?.split("\n## ")[0];
    assert.ok(section, `${name}: missing Docker run options`);
    for (const option of [
      "--pull never",
      "--network nexa-home-net",
      "--publish 127.0.0.1:8080:8080",
      "NEXA_PUBLIC_ORIGIN",
      "NEXA_ALLOW_HTTP_COOKIE",
      "--volume nexa-home-data:/data",
      "--read-only",
      "--tmpfs",
      "--cap-drop ALL",
      "--security-opt no-new-privileges",
      "--pids-limit 128",
      "--memory 512m",
      "--restart unless-stopped",
      "--stop-timeout 40",
      "--log-driver json-file",
      "--log-opt",
    ]) assert.ok(section.includes(option), `${name}: missing ${option}`);
  }
});

test("Docker backup and recovery examples retain their safe command sequence", () => {
  const expectedBackup = String.raw`set -eu
umask 077
backup_dir=$(mktemp -d "$HOME/nexa-backup.XXXXXXXX")
docker stop --time 40 nexa-home
test "$(docker inspect --format '{{.State.ExitCode}}' nexa-home)" = 0
docker inspect --format '{{.Image}}' nexa-home > "$backup_dir/image-id.txt"
docker cp --archive nexa-home:/data/. - > "$backup_dir/data.tar"
(cd "$backup_dir" && sha256sum data.tar image-id.txt > data.tar.sha256)
docker start nexa-home
printf 'Private backup directory: %s\n' "$backup_dir"`;
  const expectedRestore = [
    "set -eu",
    "backup_dir=/absolute/private/backup-directory",
    '(cd "$backup_dir" && sha256sum -c data.tar.sha256)',
    'IFS= read -r image < "$backup_dir/image-id.txt"',
    String.raw`case "$image" in sha256:*) ;; *) printf 'Invalid recorded image ID.\n' >&2; exit 1 ;; esac`,
    'docker image inspect "$image" >/dev/null',
    'recovery_volume="nexa-recovery-$(date -u +%Y%m%d%H%M%S)-$$"',
    'recovery_doctor="${recovery_volume}-doctor"',
    'if docker volume inspect "$recovery_volume" >/dev/null 2>&1; then',
    String.raw`  printf 'Recovery volume already exists; choose a new name.\n' >&2`,
    "  exit 1",
    "fi",
    'docker create --pull never --name "$recovery_doctor" --network none \\',
    '  --volume "$recovery_volume:/data" "$image" doctor',
    'docker cp --archive - "$recovery_doctor:/data" < "$backup_dir/data.tar"',
    'docker start --attach "$recovery_doctor"',
  ].join("\n");
  const expectedStart = [
    'docker network create "${recovery_volume}-net" &&',
    'docker run --pull never --detach --name "${recovery_volume}-app" \\',
    '  --network "${recovery_volume}-net" \\',
    "  --publish 127.0.0.1:18081:8080 \\",
    "  --env NEXA_PUBLIC_ORIGIN=http://127.0.0.1:18081 \\",
    "  --env NEXA_ALLOW_HTTP_COOKIE=true \\",
    '  --volume "$recovery_volume:/data" \\',
    "  --read-only --tmpfs /tmp:rw,size=16m,noexec,nosuid,nodev,mode=1777 \\",
    "  --cap-drop ALL --security-opt no-new-privileges \\",
    "  --pids-limit 128 --memory 512m --stop-timeout 40 \\",
    "  --log-driver json-file --log-opt max-size=10m --log-opt max-file=3 \\",
    '  "$image"',
  ].join("\n");
  for (const name of backupGuides) {
    const examples = operationalExamples(readFileSync(name, "utf8"));
    const backup = examples.find(({ body }) =>
      body.includes("docker stop --time 40 nexa-home"),
    );
    const restore = examples.find(({ body }) =>
      body.includes("recovery_doctor="),
    );
    const start = examples.find(({ body }) =>
      body.includes('docker network create "${recovery_volume}-net"'),
    );
    assert.equal(backup?.body, expectedBackup, name);
    assert.equal(restore?.body, expectedRestore, name);
    assert.equal(start?.body, expectedStart, name);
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
    for (const image of [
      "home",
      "management",
      "home-mobile",
      "editor-mobile",
      "layout-graphite",
      "layout-tide",
      "layout-forest",
      "layout-dune",
    ]) {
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
    assert.doesNotMatch(source, /docs\/(?:[^/)\s]+\/)?releases\.md/);
  }
});

test("Changelog versions and published dates match in every language", () => {
  const entries = (name) =>
    [
      ...readFileSync(name, "utf8").matchAll(
        /^## (\d+\.\d+\.\d+) — (\d{4}-\d{2}-\d{2})$/gm,
      ),
    ].map(([, version, date]) => [version, date]);
  const english = entries("CHANGELOG.md");
  for (const locale of languages) {
    assert.deepEqual(entries(`CHANGELOG.${locale}.md`), english, locale);
  }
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
    [
      "CHANGELOG.zh-Hans.md",
      "## 尚未发行",
      /(?:README|介绍网站|更新记录|文档).*(?:反映|同步).*(?:已发布|v?\d+\.\d+\.\d+)/i,
      "同步 README 以反映已发布的 1.6.0 版本。",
    ],
    [
      "CHANGELOG.ja.md",
      "## 未リリース",
      /(?:README|サイト|変更履歴|文書).*(?:公開済み|v?\d+\.\d+\.\d+).*(?:反映|同期)/i,
      "README に公開済みの 1.6.0 を反映しました。",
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
  for (const group of documentGroups) {
    const [english] = group;
    const original = readFileSync(english, "utf8");
    for (const name of group) {
      const source = readFileSync(name, "utf8");
      for (const other of group) {
        if (name === other) continue;
        const link = relative(dirname(name), other).split(sep).join("/");
        assert.ok(source.includes(`](${link})`), `${name}: missing ${link}`);
      }
      if (name === english) continue;
      assert.deepEqual(
        source.match(/^#{1,6} /gm),
        original.match(/^#{1,6} /gm),
        `${name}: translated section structure`,
      );
      assert.deepEqual(
        operationalExamples(source),
        operationalExamples(original),
        `${name}: examples must match English`,
      );
    }
  }
});
