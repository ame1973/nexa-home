import { test, expect, seed, post } from "./fixtures";
import { accessibility, layoutAndTargets } from "./accessibility";
import { fixtureId } from "../apps/web/src/test/fixtures";
import { serviceInput } from "../apps/web/src/lib/forms";
import type { Service } from "../apps/web/src/lib/api/client";

test("keyboard search opens selected primary links using their configured tab mode", async ({
  page,
  app,
}) => {
  const csrf = await seed(page, app, 6);
  for (const [id, path, mode] of [
    [fixtureId(100), "/healthz", "new_tab"],
    [fixtureId(101), "/readyz", "same_tab"],
  ] as const) {
    const current = await page.request.get(
      `${app.url}/api/v1/admin/services/${id}`,
    );
    const input = serviceInput((await current.json()) as Service);
    input.description = "Find me";
    input.links = [{ label: "primary", url: `${app.url}${path}` }];
    input.openMode = mode;
    const saved = await page.request.put(
      `${app.url}/api/v1/admin/services/${id}`,
      {
        data: input,
        headers: { Origin: app.url, "X-CSRF-Token": csrf },
      },
    );
    expect(saved.status()).toBe(200);
  }
  await page.goto(app.url);
  const search = page.getByRole("searchbox");
  await expect(search).toBeVisible();
  await page.keyboard.press("/");
  await expect(search).toBeFocused();
  await search.fill("Find me");
  await expect(
    page.getByRole("status").filter({ hasText: "2 results" }),
  ).toBeVisible();
  await search.press("ArrowDown");
  const first = page.getByRole("link", { name: /Synology Photos/ });
  const second = page.getByRole("link", { name: /Jellyfin/ });
  await expect(first).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(second).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(first).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(search).toBeFocused();
  const opened = page.waitForEvent("popup");
  await search.press("Enter");
  const popup = await opened;
  await popup.waitForURL(`${app.url}/healthz`);
  await popup.close();
  await search.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(second).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`${app.url}/readyz`);
});

test("tag and multi-term filters stay local, support keyboard use, and exclude hidden tags", async ({ page, app }) => {
  const csrf = await seed(page, app, 6);
  const visibleTag = await post(page.request, app, "/admin/tags", { name: "Photos" }, csrf);
  const privateTag = await post(page.request, app, "/admin/tags", { name: "Hidden tag" }, csrf);
  expect(visibleTag.status()).toBe(201);
  expect(privateTag.status()).toBe(201);
  const photoId = ((await visibleTag.json()) as { id: string }).id;
  const hiddenId = ((await privateTag.json()) as { id: string }).id;
  for (const [id, tagId, visible] of [
    [fixtureId(100), photoId, true],
    [fixtureId(101), hiddenId, false],
  ] as const) {
    const current = await page.request.get(`${app.url}/api/v1/admin/services/${id}`);
    const input = serviceInput((await current.json()) as Service);
    input.tagIds = [tagId];
    input.isVisible = visible;
    const saved = await page.request.put(`${app.url}/api/v1/admin/services/${id}`, {
      data: input,
      headers: { Origin: app.url, "X-CSRF-Token": csrf },
    });
    expect(saved.status()).toBe(200);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(app.url);
  const filter = page.getByRole("combobox", { name: "Tags" });
  await filter.click();
  await expect(page.getByRole("option", { name: "Hidden tag" })).toHaveCount(0);
  await page.getByRole("option", { name: "Photos", exact: true }).click();
  const search = page.getByRole("searchbox");
  await search.fill("MEDIA 相片");
  await expect(page.getByRole("status")).toHaveText("1 results");
  await search.press("ArrowDown");
  await expect(page.getByRole("link", { name: /Synology Photos/ })).toBeFocused();
  await accessibility(page);
  await layoutAndTargets(page);
  await search.fill("Workspace 相片");
  const empty = page.locator(".empty-state");
  await expect(empty.getByText("No matching services")).toBeVisible();
  await empty.getByRole("button", { name: "Clear" }).click();
  await expect(filter).toHaveText("All tags");
  await expect(search).toBeFocused();
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain(photoId);
});
