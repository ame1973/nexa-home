import { once } from "node:events";
import { createServer } from "node:http";
import { test, expect, loginAPI, post } from "./fixtures";
import { fixtureServices } from "../apps/web/src/test/fixtures";
import { serviceInput } from "../apps/web/src/lib/forms";
import { accessibility, layoutAndTargets } from "./accessibility";

test.use({
  notificationWebhook: true,
  notificationFailureThreshold: 2,
  notificationRecoveryThreshold: 2,
});

test("consecutive checks confirm outages and recoveries without hiding raw health", async ({
  page,
  app,
  webhook,
}) => {
  test.setTimeout(135_000);
  let status = 503;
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
    const csrf = await loginAPI(page, app);
    const input = serviceInput(fixtureServices(1)[0]);
    input.name = "Debounced NAS";
    input.categoryId = null;
    input.tagIds = [];
    input.healthCheck = {
      url: `http://127.0.0.1:${address.port}/health`,
      intervalSeconds: 30,
    };
    const created = await post(
      page.request,
      app,
      "/admin/services",
      input,
      csrf,
    );
    expect(created.status()).toBe(201);
    const { id } = (await created.json()) as { id: string };
    const diagnosticURL = `${app.url}/api/v1/admin/services/${id}/health`;
    const diagnostic = async () =>
      (await (await page.request.get(diagnosticURL)).json()) as {
        status: string;
        notificationState: string | null;
      };
    await expect
      .poll(async () => (await diagnostic()).status, { timeout: 10_000 })
      .toBe("down");
    expect((await diagnostic()).notificationState).toBe("unknown");
    expect(webhook?.events).toHaveLength(0);
    await page.goto(`${app.url}/admin/notifications`);
    await expect(
      page.getByText(/2.*consecutive failures.*2.*consecutive successes/),
    ).toBeVisible();
    await expect
      .poll(() => webhook?.events.map((event) => event.event), {
        timeout: 45_000,
        intervals: [500, 1000],
      })
      .toEqual(["down"]);
    expect((await diagnostic()).notificationState).toBe("down");
    status = 204;
    await expect
      .poll(async () => (await diagnostic()).status, {
        timeout: 45_000,
        intervals: [500, 1000],
      })
      .toBe("up");
    expect((await diagnostic()).notificationState).toBe("down");
    expect(webhook?.events.map((event) => event.event)).toEqual(["down"]);
    await page.goto(`${app.url}/admin/health`);
    const services = page.getByRole("region", { name: "Health overview" });
    await expect(services.getByText("Debounced NAS")).toBeVisible();
    await expect(
      services.getByText("Confirmed notification state: Unavailable"),
    ).toBeVisible();
    await expect(
      services.getByText("Available", { exact: true }),
    ).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await accessibility(page);
    await layoutAndTargets(page);
    await expect
      .poll(() => webhook?.events.map((event) => event.event), {
        timeout: 45_000,
        intervals: [500, 1000],
      })
      .toEqual(["down", "recovered"]);
    expect((await diagnostic()).notificationState).toBe("up");
    expect(webhook?.unsafeHeaders).toBe(false);
  } finally {
    const closed = once(target, "close");
    target.close();
    await closed;
  }
});
