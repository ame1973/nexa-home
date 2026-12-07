import AxeBuilder from "@axe-core/playwright";
import { test, expect, seed, loginAPI, post } from "./fixtures";
import { settingsInput } from "../apps/web/src/lib/forms";
import type { Settings } from "../apps/web/src/lib/api/client";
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

test("private collection state is session-scoped and cleared on logout or expiry", async ({
  page,
  app,
}) => {
  const csrf = await seed(page, app, 6);
  await page.goto(app.url);
  const media = page.getByRole("button", { name: "Media", exact: true });
  await media.click();
  expect(
    await page.evaluate(() =>
      localStorage.getItem("nexa.collapsedCollections"),
    ),
  ).toContain(fixtureId(1));
  const response = await page.request.get(`${app.url}/api/v1/admin/settings`);
  const input = settingsInput((await response.json()) as Settings);
  input.accessMode = "private";
  const saved = await page.request.put(`${app.url}/api/v1/admin/settings`, {
    data: input,
    headers: { Origin: app.url, "X-CSRF-Token": csrf },
  });
  expect(saved.status()).toBe(200);
  await page.reload();
  await expect(media).toHaveAttribute("aria-expanded", "true");
  expect(
    await page.evaluate(() =>
      localStorage.getItem("nexa.collapsedCollections"),
    ),
  ).toBeNull();
  await media.click();
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("nexa.privateCollapsedCollections"),
    ),
  ).toContain(fixtureId(1));
  await page.reload();
  await expect(media).toHaveAttribute("aria-expanded", "false");
  await page.goto(`${app.url}/admin`);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Sign out", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("nexa.privateCollapsedCollections"),
    ),
  ).toBeNull();

  const nextCSRF = await loginAPI(page, app);
  await page.goto(app.url);
  await media.click();
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("nexa.privateCollapsedCollections"),
    ),
  ).toContain(fixtureId(1));
  expect(
    (await post(page.request, app, "/auth/logout", {}, nextCSRF)).status(),
  ).toBe(204);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("nexa.privateCollapsedCollections"),
    ),
  ).toBeNull();
});
