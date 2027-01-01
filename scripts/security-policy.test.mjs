import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import YAML from "yaml";

test("a changed builder cannot reuse stale CA bundle provenance", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "nexa-ca-policy-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  mkdirSync(join(directory, "deploy"));
  mkdirSync(join(directory, "licenses"));
  const dockerfile = readFileSync("deploy/Dockerfile", "utf8");
  const builder = dockerfile.match(/golang:[^@\s]+@sha256:[a-f0-9]{64}/);
  assert.ok(builder);
  const changed = builder[0].replace(/.$/, (last) =>
    last === "0" ? "1" : "0",
  );
  writeFileSync(
    join(directory, "deploy/Dockerfile"),
    dockerfile.replace(builder[0], changed),
  );
  writeFileSync(
    join(directory, "licenses/mozilla-ca-certificates.txt"),
    readFileSync("licenses/mozilla-ca-certificates.txt"),
  );
  const result = spawnSync(
    process.execPath,
    [resolve("scripts/notices.mjs"), "--check"],
    {
      cwd: directory,
      env: { ...process.env, PATH: "" },
      encoding: "utf8",
    },
  );
  assert.notEqual(result.status, 0);
  assert.match(
    result.stderr,
    /Review the CA bundle provenance when the builder image changes/,
  );
});

test("locked dependencies exclude the reported npm advisories", () => {
  const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
  // Each affected range includes the first version and excludes the fix.
  const ranges = new Map([
    [
      "cross-spawn",
      [
        ["0.0.0", "6.0.8"],
        ["7.0.0", "7.1.1"],
      ],
    ],
    ["minimatch", [["7.4.0", "11.0.25"]]],
    ["@isaacs/nonrecursive-glob-match", [["1.0.1", "1.1.11"]]],
    [
      "js-yaml",
      [
        ["3.0.0", "3.15.3"],
        ["4.0.0", "4.3.3"],
      ],
    ],
    ["parse5", [["7.0.0", "8.1.1"]]],
  ]);
  const compare = (left, right) => {
    const a = left.split(".").map(Number);
    const b = right.split(".").map(Number);
    return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  };
  for (const [path, entry] of Object.entries(lock.packages)) {
    const affected = ranges.get(path.split("node_modules/").at(-1));
    if (!affected) continue;
    assert.match(
      entry.version,
      /^\d+\.\d+\.\d+$/,
      `${path} must use a stable version`,
    );
    for (const [start, fix] of affected) {
      assert.ok(
        compare(entry.version, start) < 0 || compare(entry.version, fix) >= 0,
        `${path}@${entry.version} is affected by a reported advisory`,
      );
    }
  }
});

test("image scan reports current findings and never presents stale reports as new", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "nexa-image-scan-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const scripts = join(directory, "scripts");
  const bin = join(directory, "bin");
  const reports = join(directory, ".local/security/reports");
  mkdirSync(scripts, { recursive: true });
  mkdirSync(bin);
  mkdirSync(reports, { recursive: true });
  writeFileSync(
    join(scripts, "scan-image.sh"),
    readFileSync("scripts/scan-image.sh"),
  );
  writeFileSync(join(directory, ".trivyignore.yaml"), "vulnerabilities: []\n");
  writeFileSync(
    join(bin, "docker"),
    `#!/bin/sh
if [ "$1" = image ]; then exit 0; fi
[ "$1" = run ] || exit 99
while [ "$#" -gt 0 ] && [ "$1" != --output ]; do shift; done
[ "$#" -ge 2 ] || exit 98
if [ -n "$FAKE_REPORT" ]; then
  printf '%s' "$FAKE_REPORT" > "$FAKE_REPORT_DIR/\${2##*/}"
fi
exit "$FAKE_EXIT"
`,
    { mode: 0o755 },
  );
  const report = join(reports, "trivy-amd64.json");
  const previous = '{"old":"stale"}';
  const findings =
    '{"Results":[{"Vulnerabilities":[{"VulnerabilityID":"FAKE-2026"}]}]}';
  const run = (code, content) => {
    writeFileSync(report, previous);
    return spawnSync("/bin/sh", [join(scripts, "scan-image.sh")], {
      cwd: directory,
      env: {
        ...process.env,
        PATH: `${bin}:${process.env.PATH}`,
        NEXA_TEST_PLATFORM: "linux/amd64",
        NEXA_TEST_IMAGE: "fixture:latest",
        FAKE_REPORT_DIR: reports,
        FAKE_REPORT: content,
        FAKE_EXIT: String(code),
      },
      encoding: "utf8",
    });
  };

  const failed = run(1, findings);
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /FAKE-2026/);
  assert.equal(readFileSync(report, "utf8"), findings);

  const unavailable = run(2, "");
  assert.equal(unavailable.status, 2);
  assert.match(unavailable.stderr, /no new report/i);
  assert.doesNotMatch(unavailable.stderr, /stale/);
  assert.equal(readFileSync(report, "utf8"), previous);

  const malformed = run(0, "not-json");
  assert.notEqual(malformed.status, 0);
  assert.equal(readFileSync(report, "utf8"), previous);

  const clean = run(0, '{"Results":[]}');
  assert.equal(clean.status, 0);
  assert.equal(readFileSync(report, "utf8"), '{"Results":[]}');
});

test("the December 2026 Go and network fixes cannot silently regress", () => {
  const mod = readFileSync("go.mod", "utf8");
  const go = mod.match(/^go (\d+\.\d+\.\d+)$/m)?.[1];
  const net = mod.match(/^\s+golang\.org\/x\/net v(\d+\.\d+\.\d+)$/m)?.[1];
  const crypto = mod.match(
    /^\s+golang\.org\/x\/crypto v(\d+\.\d+\.\d+)$/m,
  )?.[1];
  const atLeast = (actual, minimum) => {
    assert.ok(actual, "Expected a stable locked version");
    const a = actual.split(".").map(Number);
    const b = minimum.split(".").map(Number);
    return (a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) >= 0;
  };
  assert.ok(atLeast(go, "1.27.5"), "Go must include the security fixes");
  assert.ok(atLeast(net, "0.64.0"), "x/net must include the security fixes");
  assert.ok(
    atLeast(crypto, "0.60.0"),
    "x/crypto must exclude the old module advisory",
  );
  assert.ok(
    readFileSync("deploy/Dockerfile", "utf8").includes(`golang:${go}-alpine`),
    "The pinned container builder must match go.mod",
  );
});

test("the image scanner has no vulnerability exceptions", () => {
  const policy = YAML.parse(readFileSync(".trivyignore.yaml", "utf8"));
  assert.deepEqual(policy, { vulnerabilities: [] });
  const script = readFileSync("scripts/scan-image.sh", "utf8");
  assert.match(script, /--ignorefile \/policy\/ignore\.yaml --show-suppressed/);
  assert.match(script, /--exit-code 1/);
  assert.doesNotMatch(script, /--ignore-unfixed|--severity\b/);
});
