import { once } from "node:events";
import { createServer } from "node:http";
import { accessibility, layoutAndTargets } from "./accessibility";
import { test, expect, loginUI } from "./fixtures";
import type { Service } from "../apps/web/src/lib/api/client";

test.use({ notificationWebhook: true });

test("copies safely, switches links only for administrators, and reconciles a notification pause", async ({
  page,
  app,
  browser,
  webhook,
}) => {
  test.setTimeout(100_000);
  let status = 204;
  let checks = 0;
  const health = createServer((_request, response) => {
    checks++;
    response.writeHead(status).end();
  });
  health.listen(0, "127.0.0.1");
  await once(health, "listening");
  const visitor = await browser.newContext({ locale: "en-US" });
  try {
    const address = health.address();
    if (!address || typeof address === "string")
      throw new Error("No health port");
    const target = `http://127.0.0.1:${address.port}/health`;
    const primary = "https://primary.example.test";
    const lan = "http://192.0.2.1";
    const wan = "https://wan.example.test";
    await loginUI(page, app);
    await page.goto(`${app.url}/admin/services/new`);
    await page.getByLabel("Name", { exact: true }).fill("Test NAS");
    await page.getByLabel("Primary URL", { exact: true }).fill(primary);
    await page.getByLabel("LAN URL", { exact: true }).fill(lan);
    await page.getByLabel("WAN URL", { exact: true }).fill(wan);
    await page.getByRole("switch", { name: "Monitor this service" }).check();
    await page.getByLabel("Health check URL").fill(target);
    await page.getByLabel("Check interval (seconds)").fill("30");
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Services", exact: true }),
    ).toBeVisible();
    await expect.poll(() => checks).toBeGreaterThanOrEqual(1);
    const original = page.getByRole("row").filter({
      has: page.getByRole("link", { name: "Test NAS", exact: true }),
    });
    await original.getByRole("button", { name: "Actions: Test NAS" }).click();
    await page.getByRole("menuitem", { name: "Duplicate service" }).click();
    await expect(
      page.getByRole("heading", { name: "Duplicate service" }),
    ).toBeVisible();
    await expect(
      page.getByRole("switch", { name: "Visible" }),
    ).not.toBeChecked();
    await expect(
      page.getByRole("switch", { name: "Monitor this service" }),
    ).not.toBeChecked();
    await expect(page.getByLabel("LAN URL")).toHaveValue(lan);
    await page.reload(); // Direct navigation to the duplicate route remains supported.
    await expect(
      page.getByRole("heading", { name: "Duplicate service" }),
    ).toBeVisible();
    await page.getByLabel("Name", { exact: true }).fill("NAS copy");
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Services", exact: true }),
    ).toBeVisible();
    const serviceList = await page.request.get(
      `${app.url}/api/v1/admin/services?page=1&pageSize=200`,
    );
    const { items } = (await serviceList.json()) as { items: Service[] };
    const source = items.find((item) => item.name === "Test NAS")!;
    const copy = items.find((item) => item.name === "NAS copy")!;
    expect(copy.id).not.toBe(source.id);
    expect(copy.isVisible).toBe(false);
    expect(copy.healthCheck ?? null).toBeNull();
    expect(copy.links.map(({ label, url }) => ({ label, url }))).toEqual(
      source.links.map(({ label, url }) => ({ label, url })),
    );
    expect(webhook?.events).toEqual([]);

    await page.goto(app.url);
    const card = page
      .getByRole("link", { name: /Test NAS/ })
      .filter({ has: page.getByRole("heading", { name: "Test NAS" }) });
    const mode = page.getByRole("combobox", { name: "Open links using" });
    await expect(mode).toBeVisible();
    await mode.click();
    await page.getByRole("option", { name: "LAN URL" }).click();
    await expect(card).toHaveAttribute("href", lan);
    await page.reload();
    await expect(card).toHaveAttribute("href", lan);
    await mode.click();
    await page.getByRole("option", { name: "WAN URL" }).click();
    await expect(card).toHaveAttribute("href", wan);
    const anonymous = await visitor.newPage();
    await anonymous.goto(app.url);
    await expect(
      anonymous.getByRole("combobox", { name: "Open links using" }),
    ).toHaveCount(0);
    await expect(
      anonymous
        .getByRole("link", { name: /Test NAS/ })
        .filter({ has: anonymous.getByRole("heading", { name: "Test NAS" }) }),
    ).toHaveAttribute("href", primary);
    const publicBody = await (
      await visitor.request.get(`${app.url}/api/v1/public/bootstrap`)
    ).text();
    expect(publicBody).not.toContain(lan);
    expect(publicBody).not.toContain(wan);
    expect(
      await page.evaluate(() => JSON.stringify(localStorage)),
    ).not.toContain(lan);
    await page.setViewportSize({ width: 390, height: 844 });
    await layoutAndTargets(page);
    await accessibility(page);

    await page.goto(`${app.url}/admin/services/${source.id}`);
    const pause = page.getByRole("button", {
      name: "Pause notifications",
      exact: true,
    });
    await expect(pause).toBeVisible();
    await page.getByRole("combobox", { name: "Pause duration" }).click();
    await page.getByRole("option", { name: "Choose a time" }).click();
    await expect(page.getByLabel("End time")).toBeVisible();
    await layoutAndTargets(page);
    await accessibility(page);
    await page.getByRole("combobox", { name: "Pause duration" }).click();
    await page.getByRole("option", { name: "1 hour" }).click();
    await pause.click();
    await expect(page.getByText(/Notifications paused until/)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Notifications paused until/)).toBeVisible();
    status = 503;
    const before = checks;
    await page.getByRole("button", { name: "End pause", exact: true }).click();
    await expect.poll(() => checks).toBeGreaterThan(before);
    await expect
      .poll(() => webhook?.events.map((event) => event.event))
      .toEqual(["down"]);
    await expect(page.getByText("Unavailable", { exact: true })).toBeVisible();
    await layoutAndTargets(page);
    await accessibility(page);
    await page.getByRole("button", { name: "Language", exact: true }).click();
    await page
      .getByRole("menuitemradio", { name: "العربية", exact: true })
      .click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(
      page.getByRole("menuitemradio", { name: "العربية", exact: true }),
    ).toHaveCount(0);
    await layoutAndTargets(page);
    await accessibility(page);
  } finally {
    await visitor.close();
    await new Promise<void>((resolve, reject) =>
      health.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
