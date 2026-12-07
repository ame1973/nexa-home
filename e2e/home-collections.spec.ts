import AxeBuilder from "@axe-core/playwright";
import { test, expect, seed } from "./fixtures";
import { fixtureId } from "../apps/web/src/test/fixtures";

test("collection collapse survives reload and search still finds hidden cards", async ({
  page,
  app,
}) => {
  await seed(page, app, 6);
  await page.goto(app.url);
  const media = page.getByRole("button", { name: "Media", exact: true });
  await media.focus();
  await page.keyboard.press("Enter");
  await expect(media).toHaveAttribute("aria-expanded", "false");
  const stored = await page.evaluate(() =>
    localStorage.getItem("nexa.collapsedCollections"),
  );
  expect(JSON.parse(stored!)).toContain(fixtureId(1));
  expect(stored).not.toContain("Home Assistant");
  await page.reload();
  await expect(media).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("searchbox").fill("Home Assistant");
  await expect(
    page.getByRole("link", { name: /Home Assistant/ }),
  ).toBeVisible();
  await page.getByRole("searchbox").press("Escape");
  await expect(media).toHaveAttribute("aria-expanded", "false");
  await page.setViewportSize({ width: 390, height: 844 });
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(result.violations.map(({ id }) => id)).toEqual([]);
  await media.click();
  await expect(media).toHaveAttribute("aria-expanded", "true");
});
