import { test, expect, seed } from "./fixtures";
import { fixtureId } from "../apps/web/src/test/fixtures";
import { layoutAndTargets } from "./accessibility";

test("a local dashboard keeps its own order, visit counts and category filter", async ({
  page,
  app,
}) => {
  await seed(page, app);
  await page.goto(app.url);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Customize homepage").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /Add/ }).click();
  await dialog.getByLabel("Name", { exact: true }).fill("Living room");
  await dialog.getByLabel("Media", { exact: true }).check();
  await dialog.getByLabel("Recently opened").check();
  await dialog.getByLabel("Most visited").check();
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Jellyfin")).toHaveCount(0);
  await button("Arrange services").click();
  const group = page.locator(`#collection-${fixtureId(1)}`);
  const handles = group.locator('[draggable="true"]');
  await expect(handles).toHaveCount(2);
  await handles.first().dragTo(handles.last());
  await expect(group.locator("h3").first()).toHaveText("Home Assistant");
  await page.reload();
  await expect(group.locator("h3").first()).toHaveText("Home Assistant");
  const first = group.locator("a.service-link").first();
  await first.evaluate((link) =>
    link.addEventListener("click", (event) => event.preventDefault(), {
      once: true,
    }),
  );
  await first.click();
  for (const name of ["Recently opened", "Most visited"]) {
    const section = page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
    await expect(section.locator("h3")).toHaveText("Home Assistant");
  }
  const stored = await page.evaluate(() =>
    localStorage.getItem("nexa.boards.v1"),
  );
  expect(stored).not.toContain("https://");
  expect(stored).not.toContain("Home Assistant");
  await page.setViewportSize({ width: 390, height: 844 });
  await layoutAndTargets(page);
  await button("Homepage").click();
  await expect(group.locator("h3").first()).toHaveText("Synology Photos");
});
