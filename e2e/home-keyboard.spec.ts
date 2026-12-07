import { test, expect, seed } from "./fixtures";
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
