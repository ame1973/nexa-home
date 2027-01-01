import { once } from "node:events";
import { createServer } from "node:http";
import { test, expect, loginAPI, post } from "./fixtures";
import { accessibility, layoutAndTargets } from "./accessibility";
import { fixtureServices } from "../apps/web/src/test/fixtures";
import { serviceInput } from "../apps/web/src/lib/forms";

test.use({ notificationWebhook: true });

test("health history records real outages and recovery without exposing hidden targets", async ({
  page,
  app,
  webhook,
}) => {
  test.setTimeout(110_000);
  let status = 200;
  const target = createServer((_request, response) => {
    response.writeHead(status);
    response.end();
  });
  target.listen(0, "127.0.0.1");
  await once(target, "listening");
  try {
    const address = target.address();
    if (!address || typeof address === "string")
      throw new Error("Missing test target");
    const healthURL = `http://127.0.0.1:${address.port}/private-health`;
    const csrf = await loginAPI(page, app);
    const input = serviceInput(fixtureServices(1)[0]);
    input.name = "Monitored NAS";
    input.categoryId = null;
    input.tagIds = [];
    input.isVisible = false;
    input.healthCheck = { url: healthURL, intervalSeconds: 30 };
    const created = await post(
      page.request,
      app,
      "/admin/services",
      input,
      csrf,
    );
    expect(created.status()).toBe(201);
    const { id } = (await created.json()) as { id: string };
    const historyURL = `${app.url}/api/v1/admin/services/${id}/health/history`;
    const history = async () =>
      (await (await page.request.get(historyURL)).json()) as {
        status: string;
        reason: string | null;
        httpStatus: number | null;
      }[];
    await expect
      .poll(async () => (await history())[0]?.status, { timeout: 10_000 })
      .toBe("up");
    status = 503;
    await expect
      .poll(async () => (await history())[0]?.status, {
        timeout: 45_000,
        intervals: [500, 1000],
      })
      .toBe("down");
    status = 200;
    await expect
      .poll(async () => (await history())[0]?.status, {
        timeout: 45_000,
        intervals: [500, 1000],
      })
      .toBe("up");
    const events = await history();
    expect(events.map((event) => event.status)).toEqual([
      "up",
      "down",
      "up",
      "unknown",
    ]);
    expect(events[1]).toMatchObject({ reason: "http", httpStatus: 503 });
    expect(webhook).not.toBeNull();
    await expect
      .poll(() => webhook!.events.map((event) => event.event))
      .toEqual(["down", "recovered"]);
    expect(webhook!.events[0]).toMatchObject({
      serviceId: id,
      serviceName: "Monitored NAS",
      reason: "http",
      httpStatus: 503,
    });
    expect(webhook!.unsafeHeaders).toBe(false);
    expect(JSON.stringify(webhook!.events)).not.toContain(healthURL);
    expect(JSON.stringify(events)).not.toContain(healthURL);
    const publicResponse = await page.request.get(
      `${app.url}/api/v1/public/health`,
    );
    expect(await publicResponse.text()).not.toContain(id);
    await page.goto(`${app.url}/admin/services/${id}`);
    const rate = page.getByRole("img", { name: "Successful checks" });
    const responseTime = page.getByRole("img", { name: "Mean response" });
    await expect(rate.locator("rect")).toHaveCount(24);
    await expect(responseTime.locator("rect")).toHaveCount(24);
    await expect(page.getByText("66.67%", { exact: true })).toBeVisible();
    for (const days of [7, 30]) {
      await page
        .getByRole("button", { name: new RegExp("^" + days + " ") })
        .click();
      await expect(rate.locator("rect")).toHaveCount(days);
      await expect(responseTime.locator("rect")).toHaveCount(days);
    }
    const details = page
      .locator("details")
      .filter({ hasText: "Recent health events" });
    await details.locator("summary").click();
    await expect(details.getByText("Unexpected HTTP response")).toBeVisible();
    await expect(details.getByText("HTTP 503")).toBeVisible();
    await expect(details.getByText(/not an uptime calculation/)).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await accessibility(page);
    await layoutAndTargets(page);
  } finally {
    const closed = once(target, "close");
    target.close();
    await closed;
  }
});
