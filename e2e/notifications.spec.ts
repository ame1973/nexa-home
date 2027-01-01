import { test, expect, loginUI } from "./fixtures";
import { accessibility, layoutAndTargets } from "./accessibility";

test("notifications are disabled unless the operator configures a receiver", async ({
  page,
  app,
}) => {
  await loginUI(page, app);
  await page.goto(`${app.url}/admin/notifications`);
  await expect(
    page.getByRole("heading", { name: "Notifications are off" }),
  ).toBeVisible();
  await expect(page.getByText(/NEXA_NOTIFICATION_WEBHOOK/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Send test notification" }),
  ).toHaveCount(0);
});

test.describe("configured webhook", () => {
  test.use({ notificationWebhook: true });
  test("a confirmed test reaches only the local receiver and reports status", async ({
    page,
    app,
    webhook,
  }) => {
    await loginUI(page, app);
    await page.goto(`${app.url}/admin/notifications`);
    await expect(
      page.getByRole("heading", { name: "Notifications enabled" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Send test notification" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("every configured destination");
    await expect(
      dialog.getByText(/does not include service details/),
    ).toBeVisible();
    await dialog
      .getByRole("button", { name: "Send test notification" })
      .click();
    await expect.poll(() => webhook?.events.length).toBe(1);
    expect(webhook?.events[0]).toMatchObject({
      event: "test",
      serviceId: null,
      serviceName: null,
      reason: null,
      httpStatus: null,
    });
    expect(webhook?.unsafeHeaders).toBe(false);
    await expect(page.getByText(/Receiver returned success/)).toBeVisible({
      timeout: 10_000,
    });
    expect(await page.locator("body").textContent()).not.toContain(
      webhook!.url,
    );
    await expect(dialog).toBeHidden();
    expect(JSON.stringify(app.logs)).not.toContain(webhook!.url);
    await page.setViewportSize({ width: 390, height: 844 });
    await accessibility(page);
    await layoutAndTargets(page);
  });
});
