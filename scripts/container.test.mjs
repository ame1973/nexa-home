import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash, randomUUID, X509Certificate } from "node:crypto";
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { Agent } from "undici";

const image = process.env.NEXA_TEST_IMAGE || "nexa-home:1.0.0";
const platform =
  process.env.NEXA_TEST_PLATFORM ||
  `linux/${process.arch === "arm64" ? "arm64" : "amd64"}`;
assert.ok(["linux/amd64", "linux/arm64"].includes(platform));
const composeFile = process.env.NEXA_TEST_COMPOSE_FILE || "deploy/compose.yaml";
assert.ok(
  ["deploy/compose.yaml", "compose.yaml"].includes(composeFile),
  "Only reviewed Compose files may create and clean up fixture resources",
);
const qemu = process.env.NEXA_TEST_QEMU;
if (qemu)
  assert.ok(
    isAbsolute(qemu),
    "The optional user-mode emulator must be an absolute path",
  );

// Docker output can contain a first-run credential. Keep it in memory and never
// attach raw stdout/stderr to assertion errors, reports, or child-process errors.
function docker(args, { allowFailure = false, env = process.env } = {}) {
  const result = spawnSync("docker", args, {
    env,
    encoding: "utf8",
    timeout: 90_000,
    maxBuffer: 4 * 1024 * 1024,
  });
  if (!allowFailure && (result.error || result.status !== 0)) {
    const diagnostic = (result.stderr || "")
      .split("\n")
      .filter((line) => !line.includes("setupToken"))
      .join("\n")
      .replace(/[A-Za-z0-9_-]{43,}/g, "[redacted]")
      .slice(-2000);
    throw new Error(
      `Docker ${args[0]} failed (exit ${result.status ?? "unavailable"}): ${diagnostic}`,
    );
  }
  return result;
}

function startupToken(container) {
  const output = docker(["logs", container]);
  let token = "";
  for (const line of `${output.stdout}\n${output.stderr}`.split("\n")) {
    try {
      const event = JSON.parse(line);
      if (typeof event.setupToken === "string") token = event.setupToken;
    } catch {
      /* Docker may add non-JSON diagnostics. */
    }
  }
  return token;
}

async function responseJSON(response, phase, method, path) {
  try {
    return await response.json();
  } catch {
    throw new Error(
      `${phase}: ${method} ${path.split("?")[0]} returned invalid JSON`,
    );
  }
}

test("malformed credential responses do not enter test diagnostics", async () => {
  const synthetic = "not-a-real-credential";
  await assert.rejects(
    responseJSON(
      new Response(`{\"token\":\"${synthetic}`),
      "fixture",
      "POST",
      "/auth/login",
    ),
    { message: "fixture: POST /auth/login returned invalid JSON" },
  );
});

test(
  `real ${platform} local-mode image starts without environment overrides and preserves data${qemu ? " (unprivileged user-mode emulation)" : ""}`,
  { timeout: 120_000 },
  async () => {
    const suffix = randomUUID();
    const network = `nexa-local-test-${suffix}`;
    const volume = `nexa-local-data-${suffix}`;
    const names = [`nexa-local-first-${suffix}`, `nexa-local-second-${suffix}`];
    const created = new Set();
    const started = new Set();
    let networkCreated = false;
    let volumeCreated = false;
    const browserOrigin = "http://127.0.0.1:8080";
    const credentials = {
      username: "local-container-owner",
      password: "Only used by the isolated local container test",
    };
    const create = async (name) => {
      const args = [
        "create",
        "--pull",
        "never",
        "--platform",
        platform,
        "--name",
        name,
        "--network",
        network,
        "--publish",
        "127.0.0.1::8080",
        "--volume",
        `${volume}:/data`,
        "--stop-timeout",
        "40",
      ];
      if (qemu)
        args.push(
          "--entrypoint",
          "/nexa-qemu",
          "--volume",
          `${qemu}:/nexa-qemu:ro`,
        );
      args.push(
        image,
        ...(qemu ? ["/nexa-home", "serve-local"] : ["serve-local"]),
      );
      docker(args);
      created.add(name);
      const state = JSON.parse(docker(["inspect", name]).stdout)[0];
      assert.equal(
        state.Config.Env.some((value) =>
          /^(?:NEXA_PUBLIC_ORIGIN|NEXA_ALLOW_HTTP_COOKIE)=/.test(value),
        ),
        false,
        "The image must not depend on HTTP configuration overrides",
      );
      assert.ok(
        state.Mounts.some(
          (mount) =>
            mount.Type === "volume" &&
            mount.Name === volume &&
            mount.Destination === "/data",
        ),
      );
      docker(["start", name]);
      started.add(name);
      const address = docker(["port", name, "8080/tcp"]).stdout.trim();
      assert.match(address, /^127\.0\.0\.1:\d+$/);
      const url = `http://${address}`;
      for (let attempt = 0; attempt < 80; attempt++) {
        try {
          const response = await fetch(`${url}/readyz`, {
            signal: AbortSignal.timeout(1000),
          });
          if (response.ok) return url;
        } catch {
          // A newly started container may not be listening yet.
        }
        await delay(250);
      }
      assert.fail("Local-mode test container did not become ready");
    };
    const login = async (url) => {
      const response = await fetch(`${url}/api/v1/auth/login`, {
        method: "POST",
        headers: { Origin: browserOrigin, "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
        signal: AbortSignal.timeout(15_000),
      });
      assert.equal(response.status, 200, "Local login must succeed");
      const cookie = response.headers
        .getSetCookie()
        .find((value) => value.startsWith("nexa_session="));
      assert.ok(
        cookie && /;\s*HttpOnly(?:;|$)/i.test(cookie),
        "Session cookie must be HttpOnly",
      );
      assert.doesNotMatch(
        cookie,
        /;\s*Secure(?:;|$)/i,
        "Explicit local HTTP mode needs an HTTP cookie",
      );
      const me = await fetch(`${url}/api/v1/auth/me`, {
        headers: { Cookie: cookie.split(";")[0] },
        signal: AbortSignal.timeout(15_000),
      });
      assert.equal(me.status, 200, "The local session must authenticate");
    };
    try {
      docker(["network", "create", network]);
      networkCreated = true;
      docker(["volume", "create", volume]);
      volumeCreated = true;
      const first = await create(names[0]);
      const token = startupToken(names[0]);
      assert.ok(
        /^[A-Za-z0-9_-]{43}$/.test(token),
        "Local-mode setup token must be available",
      );
      const badOrigin = await fetch(`${first}/api/v1/setup`, {
        method: "POST",
        headers: {
          Origin: "http://invalid.test",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ token, ...credentials }),
        signal: AbortSignal.timeout(15_000),
      });
      assert.equal(badOrigin.status, 403, "Non-local origins must be rejected");
      const setup = await fetch(`${first}/api/v1/setup`, {
        method: "POST",
        headers: { Origin: browserOrigin, "Content-Type": "application/json" },
        body: JSON.stringify({ token, ...credentials }),
        signal: AbortSignal.timeout(15_000),
      });
      assert.equal(setup.status, 201, "Local setup must succeed");
      await login(first);
      docker([
        "exec",
        names[0],
        ...(qemu ? ["/nexa-qemu"] : []),
        "/nexa-home",
        "healthcheck",
      ]);
      docker(["stop", "--time", "40", names[0]]);
      started.delete(names[0]);
      const stopped = JSON.parse(docker(["inspect", names[0]]).stdout)[0];
      assert.equal(
        stopped.State.ExitCode,
        0,
        "Local-mode shutdown must be graceful",
      );
      docker(["rm", names[0]]);
      created.delete(names[0]);
      const second = await create(names[1]);
      const status = await fetch(`${second}/api/v1/setup/status`, {
        signal: AbortSignal.timeout(15_000),
      });
      assert.equal(status.status, 200);
      assert.equal(
        (
          await responseJSON(
            status,
            "local persistence",
            "GET",
            "/setup/status",
          )
        ).initialized,
        true,
      );
      await login(second);
    } finally {
      let cleanupFailed = false;
      for (const name of created) {
        if (
          started.has(name) &&
          docker(["stop", "--time", "40", name], { allowFailure: true })
            .status !== 0
        )
          cleanupFailed = true;
        if (docker(["rm", name], { allowFailure: true }).status !== 0)
          cleanupFailed = true;
      }
      if (
        volumeCreated &&
        docker(["volume", "rm", volume], { allowFailure: true }).status !== 0
      )
        cleanupFailed = true;
      if (
        networkCreated &&
        docker(["network", "rm", network], { allowFailure: true }).status !== 0
      )
        cleanupFailed = true;
      if (cleanupFailed)
        throw new Error("Could not clean up local-mode test resources");
    }
  },
);

test(
  `real ${platform} Compose image (${composeFile}): security, backup, restart and persistence${qemu ? " (unprivileged user-mode emulation)" : ""}`,
  { timeout: 240_000 },
  async (t) => {
    const directory = await mkdtemp(join(tmpdir(), "nexa-container-"));
    const project = `nexa-test-${randomUUID()}`;
    const contender = `${project}-contender`;
    const doctor = `${project}-doctor`;
    const proxy = `${project}-tls`;
    let tlsAgent;
    const override = join(directory, "override.yaml");
    const entrypoint = qemu ? ["/nexa-qemu", "/nexa-home"] : ["/nexa-home"];
    const composeService = {
      platform,
      pull_policy: "never",
      ...(qemu
        ? {
            entrypoint,
            volumes: [
              {
                type: "bind",
                source: qemu,
                target: "/nexa-qemu",
                read_only: true,
              },
            ],
          }
        : {}),
      healthcheck: {
        test: ["CMD", ...entrypoint, "healthcheck"],
        interval: "1s",
        start_period: "1s",
      },
    };
    // Reset build explicitly: Compose run can otherwise rebuild a multiarch tag
    // after inspecting only the daemon's native default platform. JSON values
    // are also valid YAML and safely quote the optional emulator path.
    const configuration = () =>
      "services:\n  nexa-home:\n    build: !reset null\n" +
      Object.entries(composeService)
        .map(([key, value]) => `    ${key}: ${JSON.stringify(value)}\n`)
        .join("");
    await writeFile(override, configuration());
    const selected = JSON.parse(
      docker(["image", "inspect", "--platform", platform, image]).stdout,
    )[0];
    assert.equal(`${selected.Os}/${selected.Architecture}`, platform);
    const env = {
      ...process.env,
      NEXA_IMAGE: image,
      NEXA_HOST_BIND: "127.0.0.1",
      NEXA_HOST_PORT: "0",
      NEXA_PUBLIC_ORIGIN: "",
      NEXA_TRUSTED_PROXY_CIDRS: "",
      NEXA_ALLOW_HTTP_COOKIE: "true",
      // The fixture sends test notifications only to its own app container.
      NEXA_NOTIFICATION_WEBHOOK: "http://127.0.0.1:8080/",
      NEXA_NOTIFICATION_ALLOW_HTTP: "true",
      NEXA_NOTIFICATION_FAILURE_THRESHOLD: "2",
      NEXA_NOTIFICATION_RECOVERY_THRESHOLD: "3",
      NEXA_LOG_LEVEL: "info",
    };
    const compose = (args, options) =>
      docker(
        [
          "compose",
          "--env-file",
          "/dev/null",
          "--project-name",
          project,
          "--file",
          resolve(composeFile),
          "--file",
          override,
          ...args,
        ],
        { env, ...options },
      );
    let container = "";
    let url = "";
    let cookie = "";
    let csrf = "";
    let phase = "initial HTTP setup";
    async function api(path, { method = "GET", data, status = 200 } = {}) {
      let response;
      try {
        response = await fetch(`${url}/api/v1${path}`, {
          method,
          redirect: "error",
          signal: AbortSignal.timeout(15_000),
          dispatcher: tlsAgent,
          headers: {
            Origin: url,
            Cookie: cookie,
            "X-CSRF-Token": csrf,
            ...(data instanceof FormData
              ? {}
              : { "Content-Type": "application/json" }),
          },
          body:
            data instanceof FormData
              ? data
              : data === undefined
                ? undefined
                : JSON.stringify(data),
        });
      } catch (error) {
        const reason = error?.cause?.code;
        const code =
          typeof reason === "string" && /^[A-Z0-9_]+$/.test(reason)
            ? reason
            : "unknown";
        throw new Error(
          `${phase}: ${method} ${path.split("?")[0]} failed (${code})`,
        );
      }
      assert.equal(response.status, status, `${method} ${path} status`);
      if (path === "/auth/login") {
        const sessionCookie = response.headers.getSetCookie()[0] || "";
        if (tlsAgent)
          assert.ok(
            /;\s*Secure(?:;|$)/.test(sessionCookie),
            "HTTPS login sets a Secure cookie",
          );
        cookie = sessionCookie.split(";")[0];
      }
      return status === 204
        ? undefined
        : responseJSON(response, phase, method, path);
    }
    async function waitForHealth(id, expected, attempts = 100) {
      let observed;
      for (let attempt = 0; attempt < attempts; attempt++) {
        observed = (await api("/public/health")).find(
          (item) => item.serviceId === id,
        );
        if (observed?.status === expected) return observed;
        await delay(100);
      }
      assert.equal(
        observed?.status,
        expected,
        "The monitored service reached its expected health status",
      );
    }
    function start() {
      compose([
        "up",
        "--detach",
        "--no-build",
        "--pull",
        "never",
        "--wait",
        "--wait-timeout",
        "60",
      ]);
      container = compose(["ps", "--quiet", "nexa-home"]).stdout.trim();
      assert.ok(container, "The test project has a container");
      const port = compose(["port", "nexa-home", "8080"]).stdout.trim();
      assert.ok(
        /^127\.0\.0\.1:\d+$/.test(port),
        "Only a loopback test port is published",
      );
      url = `http://${port}`;
      const state = JSON.parse(docker(["inspect", container]).stdout)[0];
      assert.equal(state.State.Health.Status, "healthy");
      assert.equal(state.Config.User, "10001:10001");
      assert.equal(state.HostConfig.ReadonlyRootfs, true);
      assert.equal(state.HostConfig.Privileged, false);
      assert.deepEqual(state.HostConfig.CapDrop, ["ALL"]);
      assert.ok(
        state.HostConfig.SecurityOpt.includes("no-new-privileges:true"),
      );
      assert.equal(state.HostConfig.PidsLimit, 128);
      assert.equal(state.HostConfig.Memory, 512 * 1024 * 1024);
      assert.equal(state.HostConfig.RestartPolicy.Name, "unless-stopped");
      assert.ok(state.HostConfig.Tmpfs["/tmp"].includes("noexec"));
      const dataMount = state.Mounts.find(
        (mount) =>
          mount.Destination === "/data" && mount.Type === "volume" && mount.RW,
      );
      assert.ok(dataMount, "Persistent data is a writable named volume");
      docker(["exec", container, ...entrypoint, "healthcheck"]);
      assert.equal(
        docker(["exec", container, "node", "--version"], { allowFailure: true })
          .status,
        127,
      );
      assert.equal(
        docker(["exec", container, "/bin/sh", "-c", "true"], {
          allowFailure: true,
        }).status,
        127,
      );
    }
    function stop() {
      compose(["stop", "nexa-home"]);
      const state = JSON.parse(docker(["inspect", container]).stdout)[0];
      assert.equal(state.State.ExitCode, 0, "SIGTERM drains and exits cleanly");
      assert.equal(state.State.OOMKilled, false);
    }
    try {
      start();
      const token = startupToken(container);
      assert.ok(
        /^[A-Za-z0-9_-]{43}$/.test(token),
        "The owned test instance issued a setup credential",
      );
      const credentials = {
        username: "container-owner",
        password: "Only used by the isolated container test",
      };
      await api("/setup", {
        method: "POST",
        data: { token, ...credentials },
        status: 201,
      });
      csrf = (await api("/auth/login", { method: "POST", data: credentials }))
        .csrfToken;
      assert.ok(cookie && csrf, "Session credentials remain in process memory");
      // The loopback-only test target is this same container's GET-only frontend.
      // A 405 confirms the configured webhook was contacted without an external receiver.
      const notification = await api("/admin/notifications");
      assert.equal(notification.enabled, true);
      assert.equal(notification.failureThreshold, 2);
      assert.equal(notification.recoveryThreshold, 3);
      assert.equal(
        JSON.stringify(notification).includes(env.NEXA_NOTIFICATION_WEBHOOK),
        false,
      );
      assert.deepEqual(
        await api("/admin/notifications/test", { method: "POST", status: 202 }),
        { queued: true },
      );
      let result;
      for (let attempt = 0; attempt < 100; attempt++) {
        result = await api("/admin/notifications");
        if (result.lastResult !== "none" && result.pending === 0) break;
        await delay(100);
      }
      assert.equal(result.lastResult, "failed");
      assert.equal(result.httpStatus, 405);
      assert.equal(result.pending, 0);
      t.diagnostic(
        "Configured webhook test reached the owned container's loopback frontend and safely reported its 405 response.",
      );
      docker([
        "exec",
        "--env",
        "NEXA_LISTEN=nexa-home:8080",
        container,
        ...entrypoint,
        "healthcheck",
      ]);

      const form = new FormData();
      form.append(
        "file",
        new Blob(
          [
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 4 L20 4 L20 20 Z" fill="#8b9fff"/></svg>',
          ],
          { type: "image/svg+xml" },
        ),
        "local.svg",
      );
      const asset = await api("/admin/assets", {
        method: "POST",
        data: form,
        status: 201,
      });
      const category = await api("/admin/categories", {
        method: "POST",
        data: {
          name: "Container services",
          description: "",
          icon: "server",
          isVisible: true,
        },
        status: 201,
      });
      const serviceInput = {
        name: "Persistent service",
        description: "Synthetic deployment test",
        categoryId: category.id,
        iconKind: "asset",
        iconValue: "Local icon",
        iconAssetId: asset.id,
        color: "#405B82",
        openMode: "new_tab",
        isFavorite: true,
        isVisible: true,
        tagIds: [],
        links: [
          { label: "primary", url: "https://service.example.test" },
          { label: "lan", url: "http://192.0.2.10:8080/private-lan" },
          { label: "wan", url: "https://alternate.example.test/private-wan" },
        ],
        healthCheck: {
          url: "http://nexa-home:8080/healthz",
          intervalSeconds: 30,
        },
      };
      const service = await api("/admin/services", {
        method: "POST",
        data: serviceInput,
        status: 201,
      });
      await api(`/admin/services/${service.id}`, {
        method: "PUT",
        data: { ...serviceInput, description: "Edited in the real container" },
      });
      await waitForHealth(service.id, "up");
      const diagnostic = await api(`/admin/services/${service.id}/health`);
      assert.equal(diagnostic.status, "up");
      assert.equal(diagnostic.httpStatus, 200);
      assert.equal(diagnostic.reason, null);
      assert.ok(
        diagnostic.checkedAt,
        "Administrator diagnostic has a timestamp",
      );
      assert.ok(
        !JSON.stringify(diagnostic).includes(serviceInput.healthCheck.url),
      );
      const publicBeforeRestore = await api("/public/bootstrap");
      assert.equal(publicBeforeRestore.services[0].links.length, 3);
      assert.ok(
        !JSON.stringify(publicBeforeRestore).includes(
          serviceInput.healthCheck.url,
        ),
        "Public bootstrap excludes the health endpoint",
      );
      const savedCookie = cookie;
      const savedCSRF = csrf;
      try {
        cookie = "";
        csrf = "";
        const anonymous = await api("/public/bootstrap");
        assert.deepEqual(
          anonymous.services[0].links.map((link) => link.label),
          ["primary"],
        );
        assert.ok(!JSON.stringify(anonymous).includes("private-lan"));
        assert.ok(!JSON.stringify(anonymous).includes("private-wan"));
        const deniedDiagnostic = await api(
          `/admin/services/${service.id}/health`,
          { status: 401 },
        );
        assert.equal(deniedDiagnostic.error.code, "UNAUTHENTICATED");
      } finally {
        cookie = savedCookie;
        csrf = savedCSRF;
      }
      const currentSettings = await api("/admin/settings");
      const {
        revision,
        updatedAt: _updatedAt,
        backgroundImage: _backgroundImage,
        ...fields
      } = currentSettings;
      const customTheme = {
        schemaVersion: 1,
        name: "Container Tide",
        variants: {
          light: {
            background: "#f0f7f8",
            surface: "#ffffff",
            accent: "#006c73",
          },
          dark: {
            background: "#0c1b22",
            surface: "#132d38",
            accent: "#6bd3cc",
          },
        },
        radius: 12,
        shadow: "none",
      };
      const customCSS =
        "@layer custom { .service-tile { border-style: dashed !important; } }";
      await api("/admin/settings", {
        method: "PUT",
        data: {
          ...fields,
          expectedRevision: revision,
          themePreset: "custom",
          layoutPreset: "forest",
          customTheme,
          customCSS,
          backgroundUpload: "UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==",
        },
      });
      const exported = await api("/admin/backup/export?includeAssets=true");
      assert.equal(exported.version, 4);
      assert.equal(exported.settings.themePreset, "custom");
      assert.equal(exported.settings.layoutPreset, "forest");
      assert.deepEqual(exported.settings.customTheme, customTheme);
      assert.equal(exported.settings.customCSS, customCSS);
      assert.equal(exported.background.mimeType, "image/webp");
      assert.equal(
        createHash("sha256")
          .update(Buffer.from(exported.background.base64, "base64"))
          .digest("hex"),
        exported.settings.backgroundImage,
      );
      assert.equal(exported.services.length, 1);
      assert.deepEqual(
        exported.services[0].healthCheck,
        serviceInput.healthCheck,
      );
      assert.equal(exported.assets.length, 1);
      assert.ok(
        !JSON.stringify(exported).includes(credentials.password),
        "Portable export excludes credentials",
      );
      const preview = await api("/admin/backup/validate", {
        method: "POST",
        data: exported,
      });
      assert.equal(preview.preview.currentAccessMode, "public");
      assert.equal(preview.preview.restoreAccessMode, "public");
      assert.deepEqual(preview.preview.healthChecks, [
        {
          serviceId: service.id,
          serviceName: serviceInput.name,
          url: serviceInput.healthCheck.url,
        },
      ]);
      await api("/admin/backup/commit", {
        method: "POST",
        data: { importToken: preview.importToken, replace: true },
      });
      assert.equal((await api("/public/bootstrap")).services[0].id, service.id);
      const icon = await fetch(`${url}${asset.url}`);
      assert.equal(icon.status, 200);
      assert.equal(icon.headers.get("content-type"), "image/svg+xml");
      await icon.arrayBuffer();
      const html = await fetch(url);
      assert.equal(html.status, 200);
      assert.ok(
        html.headers
          .get("content-security-policy")
          .includes("script-src 'self'"),
      );
      assert.ok(
        (await html.text()).includes("/static/"),
        "The image serves the embedded production SPA",
      );

      const rejected = compose(
        ["run", "--rm", "--no-deps", "--name", contender, "nexa-home", "serve"],
        { allowFailure: true },
      );
      assert.equal(
        rejected.status,
        1,
        "A second writer cannot open the shared data volume",
      );
      assert.ok(
        rejected.stderr.includes("already owned"),
        "The competing writer is rejected before SQLite opens",
      );

      docker(["export", "--output", join(directory, "rootfs.tar"), container]);
      const listing = spawnSync("tar", ["-tf", join(directory, "rootfs.tar")], {
        encoding: "utf8",
      });
      assert.equal(listing.status, 0);
      assert.ok(
        !/(^|\/)(node|npm|node_modules|sh|bash)(\/|$)/m.test(listing.stdout),
        "The exported runtime has no Node or shell",
      );
      const roots = spawnSync(
        "tar",
        [
          "-xOf",
          join(directory, "rootfs.tar"),
          "etc/ssl/certs/ca-certificates.crt",
        ],
        { encoding: "utf8" },
      );
      assert.equal(
        roots.status,
        0,
        "The runtime contains its public CA bundle",
      );
      const notice = await readFile(
        "licenses/mozilla-ca-certificates.txt",
        "utf8",
      );
      const expectedHash = notice.match(
        /^Bundle SHA-256: ([a-f0-9]{64})$/m,
      )?.[1];
      assert.ok(expectedHash, "The reviewed CA bundle hash is documented");
      assert.equal(
        createHash("sha256").update(roots.stdout).digest("hex"),
        expectedHash,
        "The shipped CA bundle matches its reviewed provenance",
      );
      const certificates =
        roots.stdout.match(
          /-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g,
        ) || [];
      assert.ok(certificates.length > 0, "The runtime CA bundle is not empty");
      assert.ok(
        certificates.some((pem) => {
          const certificate = new X509Certificate(pem);
          return (
            certificate.ca &&
            Date.parse(certificate.validFrom) <= Date.now() &&
            Date.parse(certificate.validTo) > Date.now()
          );
        }),
        "The runtime CA bundle contains a currently valid CA certificate",
      );

      phase = "replacement container";
      stop();
      compose(["rm", "--force", "nexa-home"]);
      start(); // A new container, not just a process restart, reuses only the named volume.
      assert.equal(
        startupToken(container),
        "",
        "Initialized data never issues a new setup token",
      );
      assert.equal(
        (await api("/auth/me")).username,
        credentials.username,
        "The pre-restart session remains valid",
      );
      const persisted = await api("/admin/backup/export?includeAssets=true");
      assert.deepEqual(
        persisted.services.map(
          ({ healthCheck: _healthCheck, ...visible }) => visible,
        ),
        (await api("/public/bootstrap")).services,
      );
      assert.deepEqual(
        persisted.services[0].healthCheck,
        serviceInput.healthCheck,
      );
      // A self-check can run before the restarted listener accepts connections.
      await waitForHealth(service.id, "up", 350);
      assert.equal(persisted.services[0].id, service.id);
      assert.equal(
        persisted.services[0].description,
        "Edited in the real container",
      );
      assert.deepEqual(persisted.assets, exported.assets);
      assert.deepEqual(persisted.background, exported.background);
      for (const key of [
        "themePreset",
        "layoutPreset",
        "customTheme",
        "customCSS",
        "backgroundImage",
      ]) {
        assert.deepEqual(
          persisted.settings[key],
          exported.settings[key],
          `Replacement preserves ${key}`,
        );
      }
      assert.equal((await fetch(`${url}${asset.url}`)).status, 200);
      phase = "cold archive recovery";
      stop();
      const archived = spawnSync(
        "docker",
        ["cp", "--archive", `${container}:/data/.`, "-"],
        {
          timeout: 30_000,
          maxBuffer: 64 * 1024 * 1024,
        },
      );
      assert.equal(
        archived.status,
        0,
        "A stopped complete data directory can be archived",
      );
      const archivePath = join(directory, "stopped-data.tar");
      await writeFile(archivePath, archived.stdout, { mode: 0o600 });
      compose(["rm", "--force", "nexa-home"]);
      // Both volumes stay declared in this unique project's configuration, so
      // Compose alone owns cleanup; no inspected or query-selected volume is deleted.
      composeService.volumes = [
        ...(composeService.volumes || []),
        {
          type: "volume",
          source: "recovered_data",
          target: "/data",
        },
      ];
      await writeFile(
        override,
        configuration() + "volumes:\n  recovered_data: {}\n",
      );
      compose(["create", "--no-build", "--pull", "never", "nexa-home"]);
      container = compose([
        "ps",
        "--all",
        "--quiet",
        "nexa-home",
      ]).stdout.trim();
      assert.ok(container, "Recovery creates a separate stopped container");
      const recoveryMount = JSON.parse(
        docker(["inspect", container]).stdout,
      )[0].Mounts.find((mount) => mount.Destination === "/data");
      assert.equal(recoveryMount?.Type, "volume");
      assert.equal(
        recoveryMount?.Name,
        `${project}_recovered_data`,
        "Cold restore uses the new recovery volume, not the original data volume",
      );
      const copied = spawnSync(
        "docker",
        ["cp", "--archive", "-", `${container}:/data`],
        {
          input: await readFile(archivePath),
          timeout: 30_000,
          maxBuffer: 64 * 1024 * 1024,
        },
      );
      assert.equal(
        copied.status,
        0,
        "Archive restore preserves UID and private file modes",
      );
      start();
      assert.equal(
        startupToken(container),
        "",
        "Cold restore preserves initialization",
      );
      assert.equal((await api("/auth/me")).username, credentials.username);
      const recovered = await api("/admin/backup/export?includeAssets=true");
      for (const key of [
        "settings",
        "categories",
        "tags",
        "services",
        "assets",
        "background",
      ])
        assert.deepEqual(
          recovered[key],
          persisted[key],
          `Cold restore preserves ${key}`,
        );
      await waitForHealth(service.id, "up", 350);
      await api(`/admin/services/${service.id}`, {
        method: "DELETE",
        status: 204,
      });
      assert.equal((await api("/public/bootstrap")).services.length, 0);
      assert.deepEqual(await api("/public/health"), []);

      phase = "CSV import and administrator overview";
      const capacityBeforeImport = await api("/admin/backup/capacity");
      const csv =
        "name,url\nContainer import,https://import.example.test\nDuplicate,https://import.example.test\nInvalid,javascript:alert(1)\n";
      const importPreview = await api("/admin/services/import/preview", {
        method: "POST",
        data: { csv },
      });
      assert.deepEqual(
        importPreview.rows.map((row) => row.status),
        ["ready", "duplicate", "invalid"],
      );
      assert.deepEqual(
        await api("/admin/services/import/commit", {
          method: "POST",
          data: { csv, fingerprint: importPreview.fingerprint },
        }),
        { imported: 1 },
      );
      assert.equal((await api("/public/bootstrap")).services.length, 0);
      const imported = (await api("/admin/health")).services.find(
        (item) => item.name === "Container import",
      );
      assert.equal(imported?.isVisible, false);
      assert.equal(imported?.status, "disabled");
      assert.equal(imported?.notificationState, null);
      const capacityAfterImport = await api("/admin/backup/capacity");
      assert.equal(capacityAfterImport.limitBytes, 16 * 1024 * 1024);
      assert.ok(capacityAfterImport.usedBytes > capacityBeforeImport.usedBytes);

      // Exercise the shipped proxy example with a per-test trusted certificate.
      // No system CA store changes or TLS verification bypass are used.
      phase = "TLS proxy startup";
      const tlsDirectory = await mkdtemp(join(directory, "tls-"));
      const generated = spawnSync(
        "openssl",
        [
          "req",
          "-x509",
          "-newkey",
          "rsa:2048",
          "-nodes",
          "-days",
          "1",
          "-subj",
          "/CN=localhost",
          "-addext",
          "subjectAltName=DNS:localhost,DNS:nexa-health-target,IP:127.0.0.1",
          "-keyout",
          join(tlsDirectory, "privkey.pem"),
          "-out",
          join(tlsDirectory, "fullchain.pem"),
        ],
        { timeout: 30_000 },
      );
      assert.equal(
        generated.status,
        0,
        "A private test certificate can be created",
      );
      await chmod(join(tlsDirectory, "fullchain.pem"), 0o644);
      const site = (await readFile("deploy/nginx.conf.example", "utf8"))
        .replace("listen 443 ssl;", "listen 8443 ssl;")
        .replace("server_name home.example.com;", "server_name localhost;")
        .replace("http://127.0.0.1:8080", "http://nexa-home:8080");
      const proxyConfig = join(directory, "nginx.conf");
      await writeFile(
        proxyConfig,
        `pid /tmp/nginx.pid;\nerror_log /dev/stderr warn;\nevents { worker_connections 128; }\nhttp {\nclient_body_temp_path /tmp/client;\nproxy_temp_path /tmp/proxy;\nfastcgi_temp_path /tmp/fastcgi;\nuwsgi_temp_path /tmp/uwsgi;\nscgi_temp_path /tmp/scgi;\nserver { listen 8444 ssl; server_name nexa-health-target; ssl_certificate /etc/nginx/tls/fullchain.pem; ssl_certificate_key /etc/nginx/tls/privkey.pem; location = /ready { return 204; } }\n${site}\n}\n`,
        { mode: 0o600 },
      );
      docker([
        "run",
        "--detach",
        "--name",
        proxy,
        "--network",
        `${project}_default`,
        "--network-alias",
        "nexa-health-target",
        "--user",
        `${process.getuid()}:${process.getgid()}`,
        "--read-only",
        "--cap-drop=ALL",
        "--security-opt=no-new-privileges:true",
        "--tmpfs",
        "/tmp:rw,size=16m,noexec,nosuid,nodev",
        "--publish",
        "127.0.0.1::8443",
        "--mount",
        `type=bind,src=${tlsDirectory},dst=/etc/nginx/tls,readonly`,
        "--mount",
        `type=bind,src=${proxyConfig},dst=/etc/nginx/nginx.conf,readonly`,
        "--entrypoint",
        "nginx",
        "nginx:1.30.6-alpine@sha256:0e52bd054126cdc040b1276c0af347aeb02a41b9cfe305d6094767ac30e97949",
        "-g",
        "daemon off;",
      ]);
      const proxyAddress = docker(["port", proxy, "8443"]).stdout.trim();
      assert.ok(
        /^127\.0\.0\.1:\d+$/.test(proxyAddress),
        "TLS proxy is loopback-only",
      );
      const secureOrigin = `https://${proxyAddress}`;
      const proxyIP = JSON.parse(docker(["inspect", proxy]).stdout)[0]
        .NetworkSettings.Networks[`${project}_default`].IPAddress;
      stop();
      env.NEXA_PUBLIC_ORIGIN = secureOrigin;
      env.NEXA_ALLOW_HTTP_COOKIE = "false";
      env.NEXA_TRUSTED_PROXY_CIDRS = `${proxyIP}/32`;
      start();
      docker(["exec", proxy, "nginx", "-s", "reload"]);
      tlsAgent = new Agent({
        connect: { ca: await readFile(join(tlsDirectory, "fullchain.pem")) },
      });
      let ready = false;
      for (let attempt = 0; attempt < 50; attempt++) {
        try {
          const response = await fetch(`${secureOrigin}/readyz`, {
            dispatcher: tlsAgent,
            signal: AbortSignal.timeout(2000),
          });
          ready = response.status === 200;
          await response.body.cancel();
          if (ready) break;
        } catch {
          /* Wait only for this owned proxy's real readiness. */
        }
        await delay(100);
      }
      assert.ok(
        ready,
        "Trusted TLS readiness succeeds with certificate verification enabled",
      );
      await assert.rejects(
        fetch(`${secureOrigin}/healthz`, { signal: AbortSignal.timeout(5000) }),
        (error) => error.cause?.code === "DEPTH_ZERO_SELF_SIGNED_CERT",
        "The same certificate is rejected without the explicit test CA",
      );
      url = secureOrigin;
      phase = "verified HTTPS";
      csrf = (await api("/auth/login", { method: "POST", data: credentials }))
        .csrfToken;
      assert.equal((await api("/auth/me")).username, credentials.username);
      assert.ok(
        (await api("/admin/health")).services.some(
          (item) => item.serviceId === imported.serviceId && !item.isVisible,
        ),
        "The imported hidden service survives the HTTPS container restart",
      );
      const tlsHealth = await api("/admin/services", {
        method: "POST",
        data: {
          ...serviceInput,
          name: "HTTPS health test",
          healthCheck: {
            url: "https://nexa-health-target:8444/ready",
            intervalSeconds: 30,
          },
        },
        status: 201,
      });
      await waitForHealth(tlsHealth.id, "down");
      phase = "TLS CA mount and restart";
      composeService.volumes.push({
        type: "bind",
        source: join(tlsDirectory, "fullchain.pem"),
        target: "/etc/ssl/certs/nexa-test-root.crt",
        read_only: true,
      });
      await writeFile(
        override,
        configuration() + "volumes:\n  recovered_data: {}\n",
      );
      stop();
      start();
      const rootMount = JSON.parse(
        docker(["inspect", container]).stdout,
      )[0].Mounts.find(
        (mount) => mount.Destination === "/etc/ssl/certs/nexa-test-root.crt",
      );
      assert.equal(rootMount?.Type, "bind", "The test CA is mounted");
      assert.equal(rootMount?.RW, false, "The test CA mount is read-only");
      docker(["exec", proxy, "nginx", "-s", "reload"]);
      url = secureOrigin;
      assert.equal((await api("/auth/me")).username, credentials.username);
      await waitForHealth(tlsHealth.id, "up");
      const secureTag = await api("/admin/tags", {
        method: "POST",
        data: { name: "TLS verified" },
        status: 201,
      });
      await api(`/admin/tags/${secureTag.id}`, {
        method: "DELETE",
        status: 204,
      });
      const forged = await fetch(`${url}/api/v1/admin/tags`, {
        method: "POST",
        dispatcher: tlsAgent,
        signal: AbortSignal.timeout(5000),
        headers: {
          Origin: "https://attacker.example",
          Cookie: cookie,
          "X-CSRF-Token": csrf,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: "Must not be created" }),
      });
      assert.equal(
        forged.status,
        403,
        "The real HTTPS proxy does not bypass exact Origin checks",
      );
      await forged.body.cancel();
      const securePage = await fetch(url, { dispatcher: tlsAgent });
      assert.equal(securePage.status, 200);
      assert.equal(
        securePage.headers.get("strict-transport-security"),
        "max-age=31536000",
      );
      assert.ok(
        securePage.headers
          .get("content-security-policy")
          .includes("script-src 'self'"),
      );
      await securePage.body.cancel();
      await tlsAgent.close();
      tlsAgent = undefined;
      stop();
      compose([
        "run",
        "--rm",
        "--no-deps",
        "--name",
        doctor,
        "nexa-home",
        "doctor",
      ]);
      assert.equal(
        JSON.parse(
          docker(["image", "inspect", "--platform", platform, image]).stdout,
        )[0].Id,
        selected.Id,
        "The deployment test never rebuilds or replaces the selected image",
      );
      t.diagnostic(
        "Real setup/login, icon and catalog CRUD, CSV import, capacity and health overview, portable restore, replacement-container persistence, cold archive recovery to a fresh volume, verified HTTPS/Secure cookies/Origin boundaries, retained session, exclusive lock and offline doctor passed; no credentials captured.",
      );
    } catch (error) {
      t.diagnostic(`Deployment phase: ${phase}`);
      throw error;
    } finally {
      // Only this random, session-created project and its explicitly named helpers.
      try {
        await tlsAgent?.close();
      } finally {
        docker(["rm", "--force", contender, doctor, proxy], {
          allowFailure: true,
        });
        compose(["down", "--volumes", "--timeout", "40"]);
        await rm(directory, { recursive: true, force: true });
      }
    }
  },
);

test(
  `real ${platform} registry roundtrip preserves release index annotations and immutable digests`,
  { timeout: 120_000 },
  async (t) => {
    const selected = JSON.parse(
      docker(["image", "inspect", "--platform", platform, image]).stdout,
    )[0];
    const annotations = Object.fromEntries(
      ["version", "revision", "source"].map((key) => {
        const name = `org.opencontainers.image.${key}`;
        const value = selected.Config.Labels?.[name];
        assert.equal(typeof value, "string", name);
        return [name, value];
      }),
    );
    const directory = await mkdtemp(join(tmpdir(), "nexa-registry-"));
    let registry = "";
    let staging = "";
    t.after(async () => {
      try {
        if (staging) docker(["image", "rm", staging], { allowFailure: true });
      } finally {
        if (registry) docker(["rm", "--force", registry]);
        await rm(directory, { recursive: true, force: true });
      }
    });
    // Both the daemon push and the socket-free Buildx client use the daemon's
    // loopback namespace, including when the daemon runs in Docker Desktop's VM.
    const buildx = (args) =>
      docker([
        "run",
        "--rm",
        "--network",
        "host",
        "--user",
        `${process.getuid()}:${process.getgid()}`,
        "--read-only",
        "--cap-drop=ALL",
        "--security-opt=no-new-privileges:true",
        "--env",
        "HOME=/tmp",
        "--tmpfs",
        "/tmp:rw,size=16m,noexec,nosuid,nodev",
        "--mount",
        `type=bind,src=${directory},dst=/output`,
        "--entrypoint",
        "/buildx",
        "docker/buildx-bin:0.38.2@sha256:1fb51a05e9455e21396698b774446ff80d80fd53f17079d82aaee9c195f962f9",
        ...args.map((value) =>
          value.startsWith(`${directory}/`)
            ? `/output/${value.slice(directory.length + 1)}`
            : value,
        ),
      ]);
    registry = docker([
      "create",
      "--network",
      "host",
      "--user",
      "10001:10001",
      "--read-only",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges:true",
      "--tmpfs",
      "/var/lib/registry:rw,size=256m,noexec,nosuid,nodev,mode=0700,uid=10001,gid=10001",
      "--env",
      "REGISTRY_HTTP_ADDR=127.0.0.1:0",
      "registry:3.0.0@sha256:6c5666b861f3505b116bb9aa9b25175e71210414bd010d92035ff64018f9457e",
    ]).stdout.trim();
    assert.match(registry, /^[0-9a-f]{64}$/);
    docker(["start", registry]);
    let address = "";
    for (let attempt = 0; attempt < 50; attempt++) {
      const logs = docker(["logs", registry]);
      address =
        `${logs.stdout}\n${logs.stderr}`.match(
          /listening on (127\.0\.0\.1:\d+)/,
        )?.[1] || "";
      if (address) break;
      await delay(100);
    }
    assert.match(
      address,
      /^127\.0\.0\.1:\d+$/,
      "The registry must listen only on an assigned loopback port",
    );
    const repository = `${address}/nexa-${randomUUID()}`;
    staging = `${repository}:runtime`;
    docker(["image", "tag", image, staging]);
    const archive = join(directory, "image.tar");
    docker([
      "image",
      "save",
      "--platform",
      platform,
      "--output",
      archive,
      staging,
    ]);
    docker(["image", "rm", staging]);
    docker(["image", "load", "--input", archive]);
    docker(["image", "push", staging]);
    const references = JSON.parse(
      docker([
        "image",
        "inspect",
        "--platform",
        platform,
        "--format",
        "{{json .RepoDigests}}",
        staging,
      ]).stdout,
    ).filter((reference) => reference.startsWith(`${repository}@`));
    assert.equal(references.length, 1);
    const runtime = JSON.parse(
      buildx(["imagetools", "inspect", "--raw", references[0]]).stdout,
    );
    const expected = runtime.manifests
      ? runtime.manifests.find(
          (entry) =>
            `${entry.platform?.os}/${entry.platform?.architecture}` ===
            platform,
        ).digest
      : references[0].split("@")[1];
    const published = join(directory, "published.json");
    buildx([
      "imagetools",
      "create",
      "--metadata-file",
      published,
      ...Object.entries(annotations).flatMap(([key, value]) => [
        "--annotation",
        `index:${key}=${value}`,
      ]),
      "--tag",
      `${repository}:version`,
      references[0],
    ]);
    const digest = JSON.parse(await readFile(published, "utf8"))[
      "containerimage.descriptor"
    ].digest;
    const immutable = `${repository}@${digest}`;
    const index = JSON.parse(
      buildx(["imagetools", "inspect", "--raw", immutable]).stdout,
    );
    assert.deepEqual(
      index.annotations,
      annotations,
      "OCI release annotations must survive actual save/load/push and index creation",
    );
    assert.equal(index.mediaType, "application/vnd.oci.image.index.v1+json");
    const runtimeEntries = index.manifests.filter(
      (entry) => entry.platform?.os !== "unknown",
    );
    assert.equal(runtimeEntries.length, 1);
    assert.equal(
      `${runtimeEntries[0].platform.os}/${runtimeEntries[0].platform.architecture}`,
      platform,
    );
    assert.equal(
      runtimeEntries[0].digest,
      expected,
      "Index creation must not change the tested runtime manifest",
    );
    const promoted = join(directory, "latest.json");
    buildx([
      "imagetools",
      "create",
      "--metadata-file",
      promoted,
      "--tag",
      `${repository}:latest`,
      immutable,
    ]);
    assert.equal(
      JSON.parse(await readFile(promoted, "utf8"))["containerimage.descriptor"]
        .digest,
      digest,
      "Latest promotion must copy the exact annotated version index",
    );
    t.diagnostic(
      "Only a loopback, credential-free registry was written; version annotations, runtime digest and exact latest promotion passed.",
    );
  },
);
