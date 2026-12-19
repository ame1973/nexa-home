import { test, expect, loginUI, loginAPI } from "./fixtures";
import { accessibility, layoutAndTargets } from "./accessibility";
import { backupReminderKey } from "../apps/web/src/lib/backup-reminder";
import { localeRegistry } from "../apps/web/src/test/locales";

test("backup reminder records only started image-inclusive exports in this browser", async ({
  page,
  app,
}) => {
  await loginUI(page, app);
  const reminder = page.getByRole("complementary", { name: "Backup reminder" });
  await expect(
    reminder.getByText(/No configuration backup with images/),
  ).toBeVisible();
  await reminder.getByRole("link", { name: "Open backup" }).click();
  await page.getByLabel("Include icons and site background").uncheck();
  let download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export backup", exact: true })
    .click();
  await download;
  expect(
    await page.evaluate((key) => localStorage.getItem(key), backupReminderKey),
  ).toBeNull();
  await page.getByLabel("Include icons and site background").check();
  const before = Date.now();
  download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export backup", exact: true })
    .click();
  await download;
  const recorded = await page.evaluate(
    (key) => localStorage.getItem(key),
    backupReminderKey,
  );
  expect(Number(recorded)).toBeGreaterThanOrEqual(before);
  await expect(
    reminder.getByText(/Last configuration backup with images started/),
  ).toBeVisible();
  await page.goto(`${app.url}/admin`);
  await page.reload();
  await expect(
    reminder.getByText(/Last configuration backup with images started/),
  ).toBeVisible();
  await expect(reminder.getByText(/cannot verify/)).toBeVisible();
  const other = await page.context().newPage();
  try {
    await other.goto(`${app.url}/admin`);
    await other.evaluate(
      (key) =>
        localStorage.setItem(
          key,
          String(Date.now() - 31 * 24 * 60 * 60 * 1000),
        ),
      backupReminderKey,
    );
    await expect(reminder.getByText(/at least 30 days/)).toBeVisible();
    await other.evaluate(
      (key) =>
        localStorage.setItem(key, String(Date.now() + 24 * 60 * 60 * 1000)),
      backupReminderKey,
    );
    await expect(
      reminder.getByText(/No configuration backup with images/),
    ).toBeVisible();
  } finally {
    await other.close();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await accessibility(page);
  await layoutAndTargets(page);
});

test("capacity matches the actual full export and remains administrator-only", async ({
  page,
  app,
  browser,
}, testInfo) => {
  await loginAPI(page, app);
  const capacityResponse = await page.request.get(
    `${app.url}/api/v1/admin/backup/capacity`,
  );
  expect(capacityResponse.status()).toBe(200);
  const capacity = (await capacityResponse.json()) as {
    usedBytes: number;
    limitBytes: number;
  };
  const exported = await page.request.get(
    `${app.url}/api/v1/admin/backup/export`,
  );
  expect(capacity.usedBytes).toBe(
    Buffer.byteLength(await exported.text(), "utf8"),
  );
  expect(capacity.limitBytes).toBe(16 * 1024 * 1024);
  const visitor = await browser.newContext();
  try {
    expect(
      (
        await visitor.request.get(`${app.url}/api/v1/admin/backup/capacity`)
      ).status(),
    ).toBe(401);
  } finally {
    await visitor.close();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${app.url}/admin/backup`);
  const section = page.getByRole("region", {
    name: "Portable backup capacity",
  });
  const formatted = new Intl.NumberFormat("en", {
    style: "unit",
    unit: "byte",
    unitDisplay: "short",
    maximumFractionDigits: 0,
  }).format(capacity.usedBytes);
  await expect(section).toContainText(formatted);
  await accessibility(page);
  await layoutAndTargets(page);
  await page.screenshot({
    path: testInfo.outputPath("backup-capacity.png"),
    fullPage: true,
  });
});

test.describe("Arabic backup reminder", () => {
  test.use({ locale: "ar-SA" });
  test("uses RTL and remains accessible on mobile", async ({ page, app }) => {
    await loginAPI(page, app);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${app.url}/admin`);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(
      page.getByRole("complementary", {
        name: localeRegistry.ar.messages.backupReminderTitle,
      }),
    ).toBeVisible();
    await accessibility(page);
    await layoutAndTargets(page);
    await page.goto(`${app.url}/admin/backup`);
    await expect(
      page.getByRole("region", {
        name: localeRegistry.ar.messages.backupCapacityTitle,
      }),
    ).toBeVisible();
    await accessibility(page);
    await layoutAndTargets(page);
  });
});
