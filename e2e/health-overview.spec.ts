import { once } from "node:events";
import { createServer } from "node:http";
import { test, expect, loginAPI, post } from "./fixtures";
import { accessibility, layoutAndTargets } from "./accessibility";
import { fixtureServices } from "../apps/web/src/test/fixtures";
import { serviceInput } from "../apps/web/src/lib/forms";
import { localeRegistry } from "../apps/web/src/test/locales";

test("administrator overview combines current private status and bounded events", { tag: "@smoke" }, async ({
  page,
  app,
  browser,
}, testInfo) => {
  const target = createServer((request, response) => {
    response.writeHead(request.url === "/ok" ? 204 : 503);
    response.end("private fixture body");
  });
  target.listen(0, "127.0.0.1");
  await once(target, "listening");
  try {
    const address = target.address();
    if (!address || typeof address === "string")
      throw new Error("Missing test target");
    const csrf = await loginAPI(page, app);
    const ids: string[] = [];
    for (const [name, path, visible] of [
      ["Hidden NAS", "/hidden", false],
      ["Visible NAS", "/ok", true],
    ] as const) {
      const input = serviceInput(fixtureServices(1)[0]);
      input.name = name;
      input.categoryId = null;
      input.tagIds = [];
      input.isVisible = visible;
      input.healthCheck = {
        url: `http://127.0.0.1:${address.port}${path}`,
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
      ids.push(((await created.json()) as { id: string }).id);
    }
    const overviewURL = `${app.url}/api/v1/admin/health`;
    await expect
      .poll(async () => {
        const response = await page.request.get(overviewURL);
        const result = (await response.json()) as {
          services: { serviceId: string; status: string }[];
        };
        return result.services.find((service) => service.serviceId === ids[0])
          ?.status;
      })
      .toBe("down");
    const response = await page.request.get(overviewURL);
    const body = await response.text();
    expect(body).toContain("Hidden NAS");
    expect(body).not.toContain("/hidden");
    expect(body).not.toContain("private fixture body");
    const visitor = await browser.newContext();
    try {
      expect((await visitor.request.get(overviewURL)).status()).toBe(401);
      expect(
        await (
          await visitor.request.get(`${app.url}/api/v1/public/health`)
        ).text(),
      ).not.toContain(ids[0]);
    } finally {
      await visitor.close();
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(() => {
      localStorage.setItem("nexa.locale", "en");
      localStorage.setItem("nexa.theme", "light");
    });
    expect((await page.goto(`${app.url}/admin/health`))?.status()).toBe(200);
    const services = page.getByRole("region", { name: "Health overview" });
    await expect(services.getByText("Hidden NAS")).toBeVisible();
    await expect(services.getByText("Hidden", { exact: true })).toBeVisible();
    const history = page.getByRole("region", { name: "Recent health events" });
    await expect(history.getByText("Hidden NAS").first()).toBeVisible();
    await page.getByRole("combobox", { name: "Filter by status" }).click();
    await page.getByRole("option", { name: "Unavailable" }).click();
    await expect(services.getByText("Visible NAS")).toHaveCount(0);
    await accessibility(page);
    await layoutAndTargets(page);
    await page.screenshot({
      path: testInfo.outputPath("health-overview-light.png"),
      fullPage: true,
    });
  } finally {
    const closed = once(target, "close");
    target.close();
    await closed;
  }
});

test.describe("Arabic health overview", () => {
  test.use({ locale: "ar-SA" });
  test("keeps controls accessible on a small screen", async ({ page, app }) => {
    await loginAPI(page, app);
    await page.setViewportSize({ width: 390, height: 844 });
    expect((await page.goto(`${app.url}/admin/health`))?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(
      page.getByRole("heading", {
        name: localeRegistry.ar.messages.healthOverview,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("combobox", {
        name: localeRegistry.ar.messages.healthFilter,
      }),
    ).toBeVisible();
    await accessibility(page);
    await layoutAndTargets(page);
  });
});
