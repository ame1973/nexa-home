import { once } from "node:events";
import { createServer } from "node:http";
import { accessibility, layoutAndTargets } from "./accessibility";
import { test, expect, loginUI } from "./fixtures";

test("tests a draft health check from the server before saving", async ({
  page,
  app,
}) => {
  let status = 204;
  const checks: { method: string | undefined; privateHeaders: boolean }[] = [];
  const target = createServer((request, response) => {
    checks.push({
      method: request.method,
      privateHeaders: !!(
        request.headers.cookie ||
        request.headers.authorization ||
        request.headers.referer
      ),
    });
    response.writeHead(status);
    response.end(status === 204 ? undefined : "private upstream response");
  });
  target.listen(0, "127.0.0.1");
  await once(target, "listening");
  try {
    const address = target.address();
    if (!address || typeof address === "string")
      throw new Error("No test health port");
    const targetURL = `http://127.0.0.1:${address.port}/readiness`;
    let browserProbes = 0;
    page.on("request", (request) => {
      if (new URL(request.url()).origin === new URL(targetURL).origin)
        browserProbes++;
    });

    await loginUI(page, app);
    await page.setViewportSize({ width: 390, height: 1000 });
    await page.goto(`${app.url}/admin/services/new`);
    await page.getByRole("switch", { name: "Monitor this service" }).check();
    const testButton = page.getByRole("button", { name: "Test health check" });
    await expect(testButton).toBeDisabled();
    await page.getByLabel("Health check URL", { exact: true }).fill(targetURL);
    await expect(testButton).toBeEnabled();
    await expect(
      page.getByRole("button", { name: "Save changes" }),
    ).toBeDisabled();
    await testButton.click();
    await expect(page.getByText("Test result: Available")).toBeVisible();
    await expect(page.getByText("HTTP 204")).toBeVisible();
    await expect.poll(() => checks.length).toBe(1);
    expect(checks[0]).toEqual({ method: "GET", privateHeaders: false });
    expect(browserProbes).toBe(0);
    const unsaved = await page.request.get(
      `${app.url}/api/v1/admin/services?page=1&pageSize=50`,
    );
    expect(unsaved.status()).toBe(200);
    expect(((await unsaved.json()) as { total: number }).total).toBe(0);
    await layoutAndTargets(page);
    await accessibility(page);

    status = 503;
    await testButton.focus();
    await expect(testButton).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByText("Test result: Unavailable")).toBeVisible();
    await expect(page.getByText("Unexpected HTTP response")).toBeVisible();
    await expect(page.getByText("HTTP 503")).toBeVisible();
    await expect(page.getByText("private upstream response")).toHaveCount(0);
    await layoutAndTargets(page);
    await accessibility(page);
    await expect.poll(() => checks.length).toBe(2);
    await page.getByLabel("Check interval (seconds)").fill("29");
    await expect(testButton).toBeDisabled();
    await expect(page.getByText("Test result: Unavailable")).toHaveCount(0);
    await page.getByLabel("Check interval (seconds)").fill("60");

    await page.getByLabel("Name", { exact: true }).fill("Tested NAS");
    await page
      .getByLabel("Primary URL", { exact: true })
      .fill("https://nas.example.test");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(
      page.getByRole("heading", { name: "Services", exact: true }),
    ).toBeVisible();
    const saved = await page.request.get(
      `${app.url}/api/v1/admin/services?page=1&pageSize=50`,
    );
    const body = (await saved.json()) as {
      items: {
        name: string;
        healthCheck: { url: string; intervalSeconds: number } | null;
      }[];
    };
    expect(
      body.items.find((service) => service.name === "Tested NAS")?.healthCheck,
    ).toEqual({
      url: targetURL,
      intervalSeconds: 60,
    });
  } finally {
    const closed = once(target, "close");
    target.close();
    await closed;
  }
});
