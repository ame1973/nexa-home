import { readFile } from "node:fs/promises";
import { test, expect, initialize, seed } from "./fixtures";
import { accessibility, layoutAndTargets } from "./accessibility";

test("the supplied logo appears in the built app and its install icons", async ({
  page,
  app,
}, testInfo) => {
  const original = await readFile("site/images/nexa-home-logo.svg");
  const icon = await readFile("apps/web/public/favicon.svg", "utf8");
  const response = await page.request.get(`${app.url}/favicon.svg`);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/svg+xml");
  expect(await response.text()).toBe(icon);

  const checkLogo = async (selector: string) => {
    const image = page.locator(selector);
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute("src", "/favicon.svg");
    await expect(image).toHaveAttribute("alt", "");
    await expect
      .poll(() =>
        image.evaluate(
          (node: HTMLImageElement) => node.complete && node.naturalWidth > 0,
        ),
      )
      .toBe(true);
  };

  await page.goto(`${app.url}/setup`);
  await expect(
    page.getByRole("heading", { name: "Set up your home" }),
  ).toBeVisible();
  await checkLogo("header .brand-symbol img");
  await checkLogo(".auth-card .brand-symbol img");
  await initialize(page, app);
  await page.goto(`${app.url}/login`);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await checkLogo("header .brand-symbol img");
  await checkLogo(".auth-card .brand-symbol img");

  await seed(page, app, 2);
  await page.goto(app.url);
  for (const [theme, width] of [
    ["dark", 1440],
    ["light", 390],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(
      (value) => localStorage.setItem("nexa.theme", value),
      theme,
    );
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.getByRole("searchbox")).toBeVisible();
    await checkLogo("header .brand-symbol img");
    await layoutAndTargets(page);
    await accessibility(page);
    await page.locator("header.site-header").screenshot({
      path: testInfo.outputPath(`brand-${theme}-${width}.png`),
    });
  }

  const installed = await page.evaluate(async (logo) => {
    const load = async (src: string) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return image;
    };
    const source = await load(`data:image/svg+xml;base64,${logo}`);
    const pixels = (
      image: HTMLImageElement,
      size: number,
      background: boolean,
    ) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is unavailable");
      if (background) {
        context.fillStyle = "#111a2a";
        context.fillRect(0, 0, size, size);
      }
      context.drawImage(image, 0, 0, size, size);
      return context.getImageData(0, 0, size, size).data;
    };
    return Promise.all(
      (
        [
          ["/apple-touch-icon.png", 180],
          ["/pwa-192.png", 192],
          ["/pwa-512.png", 512],
        ] as const
      ).map(async ([path, size]) => {
        const image = await load(path);
        const expected = pixels(source, size, true);
        const actual = pixels(image, size, false);
        let difference = 0;
        for (let i = 0; i < actual.length; i++)
          difference += Math.abs(actual[i]! - expected[i]!);
        return {
          path,
          width: image.naturalWidth,
          height: image.naturalHeight,
          size,
          difference: difference / actual.length,
        };
      }),
    );
  }, original.toString("base64"));
  for (const { width, height, size, difference } of installed) {
    expect(width).toBe(size);
    expect(height).toBe(size);
    expect(difference).toBeLessThan(2);
  }
});
