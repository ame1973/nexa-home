import { test, expect, seed } from "./fixtures";
import { accessibility, layoutAndTargets } from "./accessibility";

test("the built app supplies an installable manifest and handles native and manual installation", async ({
  page,
  app,
}) => {
  await seed(page, app, 2);
  await page.goto(app.url);
  await expect(page.getByRole("searchbox")).toBeVisible();
  const cdp = await page.context().newCDPSession(page);
  const manifest = await cdp.send("Page.getAppManifest");
  expect(manifest.url).toBe(`${app.url}/manifest.webmanifest`);
  expect(manifest.errors).toEqual([]);
  const installability = await cdp.send("Page.getInstallabilityErrors");
  expect(installability.installabilityErrors).toEqual([]);
  const policy = (await page.request.get(app.url)).headers()[
    "content-security-policy"
  ];
  expect(policy).toContain("manifest-src 'self'");
  expect(policy).toContain("default-src 'none'");
  expect(policy).not.toContain("worker-src");
  expect(
    await page.evaluate(
      async () => (await navigator.serviceWorker.getRegistrations()).length,
    ),
  ).toBe(0);

  const captured = await page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    Object.assign(event, {
      prompt: () => {
        (
          window as Window & { testInstallPromptCalls?: number }
        ).testInstallPromptCalls = 1;
        return Promise.resolve({ outcome: "dismissed", platform: "" });
      },
    });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(captured).toBe(true);
  const install = page.getByRole("button", { name: "Install app" });
  await install.click();
  expect(
    await page.evaluate(
      () =>
        (window as Window & { testInstallPromptCalls?: number })
          .testInstallPromptCalls,
    ),
  ).toBe(1);
  await install.click();
  await page.setViewportSize({ width: 390, height: 844 });
  const dialog = page.getByRole("dialog", { name: "Install Nexa Home" });
  await expect(dialog).toContainText("iPhone or iPad");
  await expect(dialog).toContainText("does not cache services");
  await accessibility(page);
  await layoutAndTargets(page);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(install).toBeFocused();
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(install).toHaveCount(0);
});
