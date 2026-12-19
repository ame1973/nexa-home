import { once } from "node:events";
import { createServer } from "node:http";
import { test, expect, seed, loginAPI, post } from "./fixtures";
import { accessibility, layoutAndTargets } from "./accessibility";
import { localeRegistry } from "../apps/web/src/test/locales";

test("CSV preview skips errors and duplicates, rejects stale plans, and adds hidden services atomically", async ({
  page,
  app,
}, testInfo) => {
  let contacts = 0;
  const target = createServer((_request, response) => {
    contacts++;
    response.writeHead(204);
    response.end();
  });
  target.listen(0, "127.0.0.1");
  await once(target, "listening");
  try {
    const address = target.address();
    if (!address || typeof address === "string")
      throw new Error("Missing test target");
    const csrf = await seed(page, app, 6);
    const raw = [
      "name,url,category,tags",
      `"New, NAS",http://127.0.0.1:${address.port}/one,Media,"Family;Imported"`,
      `Second,http://127.0.0.1:${address.port}/two,New category,Imported`,
      "Existing,https://service-1.example.test,Media,Family",
      "Unsafe,javascript:alert(1),,",
    ].join("\r\n");
    await page.goto(`${app.url}/admin?view=services`);
    await page.getByRole("link", { name: "Import services" }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page
      .getByLabel("CSV file")
      .setInputFiles({
        name: "services.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(raw),
      });
    await page.getByRole("button", { name: "Preview import" }).click();
    let preview = page.getByRole("region", { name: "Preview import" });
    await expect(preview).toContainText(/2.*ready/);
    await expect(preview).toContainText(/1.*duplicate URLs skipped/);
    await expect(preview).toContainText(/1.*invalid rows skipped/);
    await expect(preview.getByText("New, NAS")).toBeVisible();
    await expect(
      preview.getByText("Invalid field: Primary URL."),
    ).toBeVisible();
    await expect(preview.getByRole("link")).toHaveCount(0);
    expect(contacts).toBe(0);
    await accessibility(page);
    await layoutAndTargets(page);
    await page.screenshot({
      path: testInfo.outputPath("csv-preview.png"),
      fullPage: true,
    });

    expect(
      (
        await post(
          page.request,
          app,
          "/admin/tags",
          { name: "Concurrent edit" },
          csrf,
        )
      ).status(),
    ).toBe(201);
    await preview.getByRole("button", { name: "Import services" }).click();
    let dialog = page.getByRole("alertdialog");
    await expect(dialog.getByText(/added as hidden/)).toBeVisible();
    await dialog.getByRole("button", { name: "Import services" }).click();
    await expect(page.getByRole("alert")).toContainText(
      "Preview the file again",
    );
    await expect(preview).toHaveCount(0);
    await page.getByRole("button", { name: "Preview import" }).click();
    preview = page.getByRole("region", { name: "Preview import" });
    await expect(preview).toContainText(/2.*ready/);
    await preview.getByRole("button", { name: "Import services" }).click();
    dialog = page.getByRole("alertdialog");
    await dialog.getByRole("button", { name: "Import services" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: /2.*services imported/ }),
    ).toBeVisible();
    const response = await page.request.get(
      `${app.url}/api/v1/admin/services?page=1&pageSize=200`,
    );
    const data = (await response.json()) as {
      items: {
        name: string;
        isVisible: boolean;
        healthCheck?: unknown;
        links: { url: string }[];
      }[];
    };
    const imported = data.items.filter((service) =>
      ["New, NAS", "Second"].includes(service.name),
    );
    expect(imported).toHaveLength(2);
    expect(
      imported.every((service) => !service.isVisible && !service.healthCheck),
    ).toBe(true);
    expect(data.items).toHaveLength(8);
    expect(contacts).toBe(0);
    const publicData = await (
      await page.request.get(`${app.url}/api/v1/public/bootstrap`)
    ).text();
    expect(publicData).not.toContain("New, NAS");
    expect(publicData).not.toContain(`127.0.0.1:${address.port}`);
    expect(
      JSON.stringify(
        await page.evaluate(() => ({ ...localStorage, ...sessionStorage })),
      ),
    ).not.toContain("New, NAS");
  } finally {
    const closed = once(target, "close");
    target.close();
    await closed;
  }
});

test.describe("Arabic CSV import", () => {
  test.use({ locale: "ar-SA" });
  test("preview is accessible on mobile and remains right-to-left", async ({
    page,
    app,
  }) => {
    await loginAPI(page, app);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${app.url}/admin/services/import`);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await page
      .getByLabel(localeRegistry.ar.messages.serviceImportFile)
      .setInputFiles({
        name: "services.csv",
        mimeType: "text/csv",
        buffer: Buffer.from("name,url\nNAS,https://example.test/"),
      });
    await page
      .getByRole("button", {
        name: localeRegistry.ar.messages.serviceImportPreview,
      })
      .click();
    await expect(
      page.getByRole("region", {
        name: localeRegistry.ar.messages.serviceImportPreview,
      }),
    ).toBeVisible();
    await accessibility(page);
    await layoutAndTargets(page);
  });
});
