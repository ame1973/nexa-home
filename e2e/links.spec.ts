import { once } from "node:events";
import { createServer } from "node:http";
import { accessibility, layoutAndTargets } from "./accessibility";
import { test, expect, loginUI } from "./fixtures";

test("alternative links are administrator-only and navigate only after selection", async ({
  page,
  app,
  browser,
}, testInfo) => {
  test.setTimeout(100_000);
  const requests: string[] = [];
  const target = createServer((request, response) => {
    if (["/main", "/lan", "/wan"].includes(request.url ?? ""))
      requests.push(request.url!);
    response
      .writeHead(200, { "Content-Type": "text/plain" })
      .end("Owned test destination");
  });
  target.listen(0, "127.0.0.1");
  await once(target, "listening");
  const visitor = await browser.newContext({ locale: "en-US" });
  try {
    const address = target.address();
    if (!address || typeof address === "string")
      throw new Error("No test link port");
    const destination = `http://127.0.0.1:${address.port}`;
    await loginUI(page, app);
    await page.goto(`${app.url}/admin/services/new`);
    await page.getByLabel("Name", { exact: true }).fill("Test NAS");
    await page
      .getByLabel("Primary URL", { exact: true })
      .fill(`${destination}/main`);
    await page
      .getByLabel("LAN URL", { exact: true })
      .fill(`${destination}/lan`);
    await page
      .getByLabel("WAN URL", { exact: true })
      .fill(`${destination}/wan`);
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Services", exact: true }),
    ).toBeVisible();
    await page.goto(app.url);
    const primary = page
      .getByRole("link", { name: /Test NAS/ })
      .filter({ has: page.getByRole("heading", { name: "Test NAS" }) });
    const lan = page.getByRole("link", {
      name: "LAN URL: Test NAS",
      exact: true,
    });
    const wan = page.getByRole("link", {
      name: "WAN URL: Test NAS",
      exact: true,
    });
    await expect(lan).toBeVisible();
    await expect(wan).toBeVisible();
    await expect(primary).toHaveAttribute("href", `${destination}/main`);
    await expect(lan).toHaveAttribute("href", `${destination}/lan`);
    await expect(wan).toHaveAttribute("href", `${destination}/wan`);
    expect(requests).toEqual([]);

    const anonymous = await visitor.newPage();
    await anonymous.goto(app.url);
    await expect(
      anonymous.getByRole("heading", { name: "Test NAS" }),
    ).toBeVisible();
    await expect(
      anonymous.getByRole("link", { name: "LAN URL: Test NAS" }),
    ).toHaveCount(0);
    const publicResponse = await visitor.request.get(
      `${app.url}/api/v1/public/bootstrap`,
    );
    expect(publicResponse.status()).toBe(200);
    const publicBody = await publicResponse.text();
    expect(publicBody).not.toContain(`${destination}/lan`);
    expect(publicBody).not.toContain(`${destination}/wan`);
    expect(requests).toEqual([]);

    const me = await page.request.get(`${app.url}/api/v1/auth/me`);
    expect(me.status()).toBe(200);
    const { csrfToken } = (await me.json()) as { csrfToken: string };
    const settingsResponse = await page.request.get(
      `${app.url}/api/v1/admin/settings`,
    );
    expect(settingsResponse.status()).toBe(200);
    const {
      revision,
      updatedAt: _updatedAt,
      backgroundImage: _backgroundImage,
      ...fields
    } = (await settingsResponse.json()) as Record<string, unknown>;
    const privateUpdate = await page.request.put(
      `${app.url}/api/v1/admin/settings`,
      {
        data: { ...fields, accessMode: "private", expectedRevision: revision },
        headers: { Origin: app.url, "X-CSRF-Token": csrfToken },
      },
    );
    expect(privateUpdate.status()).toBe(200);
    expect(
      (
        await visitor.request.get(`${app.url}/api/v1/public/bootstrap`)
      ).status(),
    ).toBe(401);
    await anonymous.goto(app.url);
    await expect(
      anonymous.getByRole("heading", { name: "Sign in", exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(lan).toBeVisible();
    const privateSettings = (await privateUpdate.json()) as {
      revision: number;
    };
    const publicUpdate = await page.request.put(
      `${app.url}/api/v1/admin/settings`,
      {
        data: {
          ...fields,
          accessMode: "public",
          expectedRevision: privateSettings.revision,
        },
        headers: { Origin: app.url, "X-CSRF-Token": csrfToken },
      },
    );
    expect(publicUpdate.status()).toBe(200);
    await page.reload();
    await expect(lan).toBeVisible();
    expect(requests).toEqual([]);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const layout of [
      "Grouped cards",
      "Compact index",
      "Side headings",
      "Shelves",
      "Centered gallery",
    ] as const) {
      await page
        .getByRole("button", { name: "Theme styles", exact: true })
        .click();
      const appearance = page.getByRole("dialog", { name: "Your appearance" });
      await appearance
        .getByRole("button", { name: layout, exact: true })
        .click();
      await appearance
        .getByRole("button", { name: "Use in this browser", exact: true })
        .click();
      await expect(lan).toBeVisible();
      await layoutAndTargets(page);
      await accessibility(page);
    }
    await page.screenshot({
      path: testInfo.outputPath("alternative-links-en-390.png"),
      fullPage: true,
    });
    expect(requests).toEqual([]);

    await lan.focus();
    const popupPromise = page.waitForEvent("popup");
    await page.keyboard.press("Enter");
    const popup = await popupPromise;
    await expect.poll(() => requests).toEqual(["/lan"]);
    expect(await popup.evaluate(() => window.opener)).toBeNull();
    await popup.close();

    await page.getByRole("button", { name: "Language", exact: true }).click();
    await page
      .getByRole("menuitemradio", { name: "العربية", exact: true })
      .click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(
      page.getByRole("link", {
        name: "رابط الشبكة المحلية: Test NAS",
        exact: true,
      }),
    ).toBeVisible();
    await layoutAndTargets(page);
    await accessibility(page);
    await page.screenshot({
      path: testInfo.outputPath("alternative-links-ar-390.png"),
      fullPage: true,
    });

    const logout = await page.request.post(`${app.url}/api/v1/auth/logout`, {
      headers: { Origin: app.url, "X-CSRF-Token": csrfToken },
    });
    expect(logout.status()).toBe(204);
    await expect(
      page.getByRole("link", {
        name: "رابط الشبكة المحلية: Test NAS",
        exact: true,
      }),
    ).toHaveCount(0, { timeout: 25_000 });
    expect(
      await page.evaluate(() => JSON.stringify(localStorage)),
    ).not.toContain(`${destination}/lan`);
  } finally {
    await visitor.close();
    await new Promise<void>((resolve, reject) =>
      target.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
