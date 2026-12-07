import { once } from "node:events";
import { createServer } from "node:http";
import { accessibility, layoutAndTargets } from "./accessibility";
import { test, expect, loginUI, seed } from "./fixtures";

test("service health checks repeat, update the homepage, and resume after a trusted restore", async ({
  page,
  app,
}, testInfo) => {
  test.setTimeout(100_000);
  let status = 200;
  const checks: {
    at: number;
    method: string | undefined;
    cookie: boolean;
    authorization: boolean;
    referer: boolean;
  }[] = [];
  const target = createServer((request, response) => {
    checks.push({
      at: Date.now(),
      method: request.method,
      cookie: !!request.headers.cookie,
      authorization: !!request.headers.authorization,
      referer: !!request.headers.referer,
    });
    response.writeHead(status);
    response.end();
  });
  target.listen(0, "127.0.0.1");
  await once(target, "listening");
  try {
    const address = target.address();
    if (!address || typeof address === "string")
      throw new Error("No test health port");
    const targetURL = `http://127.0.0.1:${address.port}/readiness?probe=e2e`;
    let browserProbes = 0;
    page.on("request", (request) => {
      if (new URL(request.url()).origin === new URL(targetURL).origin)
        browserProbes++;
    });

    await loginUI(page, app);
    await page.goto(`${app.url}/admin/services/new`);
    await page
      .getByRole("textbox", { name: "Name", exact: true })
      .fill("Monitored NAS");
    await page
      .getByLabel("Primary URL", { exact: true })
      .fill("https://nas.example.test");
    const toggle = page.getByRole("switch", {
      name: "Monitor this service",
      exact: true,
    });
    await expect(toggle).not.toBeChecked();
    await toggle.check();
    await page.getByLabel("Health check URL", { exact: true }).fill(targetURL);
    const interval = page.getByLabel("Check interval (seconds)", {
      exact: true,
    });
    await expect(interval).toHaveValue("60");
    await interval.fill("30");
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Services", exact: true }),
    ).toBeVisible();
    await expect.poll(() => checks.length).toBe(1);

    await page.setViewportSize({ width: 390, height: 1000 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(app.url);
    let tile = page.getByRole("link", { name: /Monitored NAS/ });
    await expect(tile.locator(".health-status")).toHaveText(/Available/);
    for (const [name, layout] of [
      ["Graphite", "Compact index"],
      ["Tide", "Side headings"],
      ["Forest", "Shelves"],
      ["Dune", "Centered gallery"],
      ["Future Glass", "Grouped cards"],
    ] as const) {
      await page
        .getByRole("button", { name: "Theme styles", exact: true })
        .click();
      const appearance = page.getByRole("dialog", { name: "Your appearance" });
      await appearance.getByRole("button", { name, exact: true }).click();
      await appearance
        .getByRole("button", { name: layout, exact: true })
        .click();
      await appearance
        .getByRole("button", { name: "Use in this browser", exact: true })
        .click();
      const status = tile.locator(".health-status");
      await expect(status).toHaveText(/Available/);
      const copy = await tile.locator(".tile-copy").boundingBox();
      const badge = await status.boundingBox();
      expect(copy).not.toBeNull();
      expect(badge).not.toBeNull();
      expect(badge!.y).toBeGreaterThanOrEqual(copy!.y + copy!.height - 1);
      await layoutAndTargets(page);
      await accessibility(page);
    }
    await layoutAndTargets(page);
    await accessibility(page);
    await page.screenshot({
      path: testInfo.outputPath("health-home-en-390.png"),
      fullPage: true,
    });

    status = 503;
    await page.getByRole("button", { name: "Language", exact: true }).click();
    await page
      .getByRole("menuitemradio", { name: "العربية", exact: true })
      .click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(tile.locator(".health-status")).toHaveText(/متاح/);
    await layoutAndTargets(page);
    await accessibility(page);
    await page.screenshot({
      path: testInfo.outputPath("health-home-ar-390.png"),
      fullPage: true,
    });

    await page.goto(`${app.url}/admin?view=services`);
    await page
      .getByRole("link", { name: "Monitored NAS", exact: true })
      .click();
    await expect(
      page.getByLabel("عنوان فحص الحالة", { exact: true }),
    ).toHaveAttribute("dir", "ltr");
    await expect(
      page.getByLabel("الفاصل بين الفحوص (بالثواني)", { exact: true }),
    ).toHaveAttribute("dir", "ltr");
    await layoutAndTargets(page);
    await accessibility(page);
    await page.screenshot({
      path: testInfo.outputPath("health-editor-ar-390.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "اللغة", exact: true }).click();
    await page
      .getByRole("menuitemradio", { name: "English", exact: true })
      .click();
    await page.goto(app.url);
    tile = page.getByRole("link", { name: /Monitored NAS/ });
    await expect
      .poll(() => checks.length, { timeout: 45_000 })
      .toBeGreaterThanOrEqual(2);
    expect(checks[1]!.at - checks[0]!.at).toBeGreaterThanOrEqual(29_500);
    await expect(tile.locator(".health-status")).toHaveText(/Unavailable/, {
      timeout: 25_000,
    });

    const bootstrapResponse = await page.request.get(
      `${app.url}/api/v1/public/bootstrap`,
    );
    expect(bootstrapResponse.status()).toBe(200);
    const publicBootstrap = await bootstrapResponse.text();
    expect(publicBootstrap).not.toContain(targetURL);
    const publicHealth = await page.request.get(
      `${app.url}/api/v1/public/health`,
    );
    expect(publicHealth.status()).toBe(200);
    expect(await publicHealth.text()).not.toContain(targetURL);
    const exported = await page.request.get(
      `${app.url}/api/v1/admin/backup/export`,
    );
    expect(exported.status()).toBe(200);
    const backup = (await exported.json()) as {
      version: number;
      services: {
        name: string;
        healthCheck?: { url: string; intervalSeconds: number };
      }[];
    };
    expect(backup.version).toBe(4);
    expect(
      backup.services.find((service) => service.name === "Monitored NAS")
        ?.healthCheck,
    ).toEqual({ url: targetURL, intervalSeconds: 30 });

    await page.goto(`${app.url}/admin?view=services`);
    await page
      .getByRole("link", { name: "Monitored NAS", exact: true })
      .click();
    await page
      .getByRole("switch", { name: "Monitor this service", exact: true })
      .uncheck();
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Services", exact: true }),
    ).toBeVisible();
    await page.goto(app.url);
    tile = page.getByRole("link", { name: /Monitored NAS/ });
    await expect(tile.locator(".health-status")).toHaveCount(0);
    const disabledHealth = await page.request.get(
      `${app.url}/api/v1/public/health`,
    );
    expect(await disabledHealth.json()).toEqual([]);

    await page.goto(`${app.url}/admin/backup`);
    await page.getByLabel("Backup JSON file", { exact: true }).setInputFiles({
      name: "trusted-backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(backup)),
    });
    await page
      .getByRole("button", { name: "Validate backup", exact: true })
      .click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText(
      "Restored health checks will contact their configured addresses. Restore only trusted backups.",
    );
    await dialog
      .getByLabel("I understand this replaces the current configuration.", {
        exact: true,
      })
      .check();
    const beforeRestore = checks.length;
    await dialog
      .getByRole("button", { name: "Replace configuration", exact: true })
      .click();
    await expect(dialog).toHaveCount(0);
    await expect.poll(() => checks.length).toBeGreaterThan(beforeRestore);
    await page.goto(app.url);
    tile = page.getByRole("link", { name: /Monitored NAS/ });
    await expect(tile.locator(".health-status")).toHaveText(/Unavailable/);

    expect(browserProbes).toBe(0);
    for (const check of checks) {
      expect(check).toMatchObject({
        method: "GET",
        cookie: false,
        authorization: false,
        referer: false,
      });
    }
    expect(JSON.stringify(app.logs)).not.toContain(targetURL);
  } finally {
    await new Promise<void>((resolve, reject) =>
      target.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

test("backup preview shows private access and hidden health targets without making requests", async ({
  page,
  app,
}, testInfo) => {
  let checks = 0;
  const target = createServer((_request, response) => {
    checks++;
    response.writeHead(204).end();
  });
  target.listen(0, "127.0.0.1");
  await once(target, "listening");
  try {
    const address = target.address();
    if (!address || typeof address === "string")
      throw new Error("No test health port");
    const targetURL = `http://127.0.0.1:${address.port}/hidden-readiness`;
    await seed(page, app, 1);
    const exported = await page.request.get(
      `${app.url}/api/v1/admin/backup/export`,
    );
    expect(exported.status()).toBe(200);
    const value = (await exported.json()) as {
      settings: { accessMode: string };
      services: {
        isVisible: boolean;
        healthCheck?: { url: string; intervalSeconds: number };
      }[];
    };
    value.settings.accessMode = "private";
    value.services[0]!.isVisible = false;
    value.services[0]!.healthCheck = { url: targetURL, intervalSeconds: 30 };

    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${app.url}/admin/backup`);
    await page.getByLabel("Backup JSON file", { exact: true }).setInputFiles({
      name: "preview.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(value)),
    });
    await page.getByRole("button", { name: "Validate backup" }).click();
    let dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText(
      "At validation: Public; after restore: Private.",
    );
    const summary = dialog.getByText("Health check targets (1)");
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(
      dialog.getByText("Synology Photos", { exact: true }),
    ).toBeVisible();
    await expect(dialog.getByText(targetURL, { exact: true })).toBeVisible();
    await expect(dialog.getByText(targetURL)).toHaveAttribute("dir", "ltr");
    await expect(
      dialog.getByLabel(
        "I understand this replaces the current configuration.",
        { exact: true },
      ),
    ).toBeInViewport({ ratio: 1 });
    await expect(
      dialog.getByRole("button", { name: "Cancel", exact: true }),
    ).toBeInViewport({ ratio: 1 });
    await expect(
      dialog.getByRole("button", {
        name: "Replace configuration",
        exact: true,
      }),
    ).toBeInViewport({ ratio: 1 });
    await layoutAndTargets(page);
    await accessibility(page);
    await page.screenshot({
      path: testInfo.outputPath("restore-preview-en-390.png"),
    });
    expect(checks).toBe(0);

    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await page.getByRole("button", { name: "Language", exact: true }).click();
    await page
      .getByRole("menuitemradio", { name: "العربية", exact: true })
      .click();
    await page
      .getByRole("button", { name: "التحقق من النسخة الاحتياطية" })
      .click();
    dialog = page.getByRole("alertdialog");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await dialog.locator("summary").click();
    await expect(dialog.getByText(targetURL, { exact: true })).toBeVisible();
    await layoutAndTargets(page);
    await accessibility(page);
    await page.screenshot({
      path: testInfo.outputPath("restore-preview-ar-390.png"),
    });
    expect(checks).toBe(0);
  } finally {
    await new Promise<void>((resolve, reject) =>
      target.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

test("administrator sees sanitized health diagnostics for a hidden service", async ({
  page,
  app,
  browser,
}, testInfo) => {
  test.setTimeout(65_000);
  let checks = 0;
  let browserProbes = 0;
  const target = createServer((_request, response) => {
    checks++;
    response.writeHead(503).end("private-response-body");
  });
  target.listen(0, "127.0.0.1");
  await once(target, "listening");
  const visitor = await browser.newContext({ locale: "en-US" });
  try {
    const address = target.address();
    if (!address || typeof address === "string")
      throw new Error("No test health port");
    const targetURL = `http://127.0.0.1:${address.port}/hidden-health`;
    page.on("request", (request) => {
      if (new URL(request.url()).origin === new URL(targetURL).origin)
        browserProbes++;
    });
    await loginUI(page, app);
    await page.goto(`${app.url}/admin/services/new`);
    await page.getByLabel("Name", { exact: true }).fill("Hidden NAS");
    await page
      .getByLabel("Primary URL", { exact: true })
      .fill("https://nas.example.test");
    await page.getByRole("switch", { name: "Monitor this service" }).check();
    await page.getByLabel("Health check URL").fill(targetURL);
    await page.getByRole("switch", { name: "Visible", exact: true }).uncheck();
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Services", exact: true }),
    ).toBeVisible();
    await expect.poll(() => checks).toBe(1);
    await page.getByRole("link", { name: "Hidden NAS", exact: true }).click();
    const diagnostic = page
      .locator(".notice")
      .filter({ hasText: "Saved health check status" });
    await expect(
      diagnostic.getByText("Unavailable", { exact: true }),
    ).toBeVisible();
    await expect(
      diagnostic.getByText("Unexpected HTTP response"),
    ).toBeVisible();
    await expect(diagnostic.getByText("HTTP 503")).toBeVisible();
    await expect(diagnostic.getByText(/Last checked:/)).toBeVisible();
    const serviceID = new URL(page.url()).pathname.split("/").at(-1);
    const endpoint = `${app.url}/api/v1/admin/services/${serviceID}/health`;
    const adminResult = await page.request.get(endpoint);
    expect(adminResult.status()).toBe(200);
    const adminBody = await adminResult.text();
    expect(adminBody).not.toContain(targetURL);
    expect(adminBody).not.toContain("private-response-body");
    expect((await visitor.request.get(endpoint)).status()).toBe(401);
    expect(
      await (
        await visitor.request.get(`${app.url}/api/v1/public/health`)
      ).json(),
    ).toEqual([]);
    expect(
      await (
        await visitor.request.get(`${app.url}/api/v1/public/bootstrap`)
      ).text(),
    ).not.toContain("Hidden NAS");
    expect(browserProbes).toBe(0);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page
      .getByRole("switch", { name: "Monitor this service" })
      .scrollIntoViewIfNeeded();
    await layoutAndTargets(page);
    await accessibility(page);
    await page.screenshot({
      path: testInfo.outputPath("admin-health-en-390.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Language", exact: true }).click();
    await page
      .getByRole("menuitemradio", { name: "العربية", exact: true })
      .click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    const arabicDiagnostic = page
      .locator(".notice")
      .filter({ hasText: "حالة فحص الإعدادات المحفوظة" });
    await expect(arabicDiagnostic).toBeVisible();
    await expect(arabicDiagnostic.getByText("HTTP 503")).toBeVisible();
    await layoutAndTargets(page);
    await accessibility(page);
    await page.screenshot({
      path: testInfo.outputPath("admin-health-ar-390.png"),
      fullPage: true,
    });
    // Revoke the owned session out of band; the untouched editor must react
    // when its next passive poll receives the real server's 401 response.
    const me = await page.request.get(`${app.url}/api/v1/auth/me`);
    expect(me.status()).toBe(200);
    const { csrfToken } = (await me.json()) as { csrfToken: string };
    const logout = await page.request.post(`${app.url}/api/v1/auth/logout`, {
      headers: { Origin: app.url, "X-CSRF-Token": csrfToken },
    });
    expect(logout.status()).toBe(204);
    await expect(
      page.getByRole("heading", { name: "تسجيل الدخول", exact: true }),
    ).toBeVisible({ timeout: 25_000 });
    await expect(page.getByText("Hidden NAS", { exact: true })).toHaveCount(0);
    expect(
      await page.evaluate(() => JSON.stringify(localStorage)),
    ).not.toContain("Hidden NAS");
  } finally {
    await visitor.close();
    await new Promise<void>((resolve, reject) =>
      target.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
