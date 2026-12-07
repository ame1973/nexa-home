import AxeBuilder from "@axe-core/playwright";
import { test, expect, seed } from "./fixtures";
import { layoutAndTargets } from "./accessibility";
import { fixtureId } from "../apps/web/src/test/fixtures";
import type { Service } from "../apps/web/src/lib/api/client";

test("batch visibility changes require confirmation and affect only selected services", async ({
  page,
  app,
}) => {
  await seed(page, app, 6);
  await page.goto(`${app.url}/admin?view=services`);
  await page.getByRole("checkbox", { name: "Select Synology Photos" }).check();
  await page.getByRole("checkbox", { name: "Select Jellyfin" }).check();
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await layoutAndTargets(page);
  }
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(accessibility.violations.map(({ id }) => id)).toEqual([]);
  await page.getByRole("combobox", { name: "Batch action" }).click();
  await page.getByRole("option", { name: "Hide services" }).click();
  await page.getByRole("button", { name: "Apply to selected" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("2 services");
  await expect(dialog).toContainText("Hide services");
  await expect(dialog).toContainText("public homepage");
  await dialog.getByRole("button", { name: "Apply to selected" }).click();
  await expect(dialog).toHaveCount(0);
  for (const id of [fixtureId(100), fixtureId(101)]) {
    const response = await page.request.get(
      `${app.url}/api/v1/admin/services/${id}`,
    );
    expect(response.status()).toBe(200);
    expect(((await response.json()) as Service).isVisible).toBe(false);
  }
  const other = await page.request.get(
    `${app.url}/api/v1/admin/services/${fixtureId(102)}`,
  );
  expect(((await other.json()) as Service).isVisible).toBe(true);
  await page.goto(app.url);
  await expect(page.getByRole("link", { name: /Synology Photos/ })).toHaveCount(
    0,
  );
  await expect(page.getByRole("link", { name: /Jellyfin/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Immich/ })).toBeVisible();
});
