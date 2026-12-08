import { test, expect } from "@playwright/test";
import { createServer, type Server } from "node:http";
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { accessibility, layoutAndTargets } from "./accessibility";

let server: Server | undefined;
let base: string;
let directory = "";
let root = "";
const prefix = "/nexa-home/";
const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

test.beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "nexa-site-"));
  root = join(directory, "site");
  await cp(resolve("site"), root, { recursive: true, dereference: false });
  root = await realpath(root);
  server = createServer(async (request, response) => {
    const path = new URL(request.url ?? "/", "http://127.0.0.1").pathname;
    const relativePath = path.startsWith(prefix)
      ? path.slice(prefix.length)
      : path.slice(1);
    const file = resolve(root, relativePath || "index.html");
    if (!path.startsWith("/") || !file.startsWith(root + sep)) {
      response.writeHead(404).end();
      return;
    }
    try {
      const resolved = await realpath(file);
      if (!resolved.startsWith(root + sep)) {
        response.writeHead(404).end();
        return;
      }
      const content = await readFile(resolved);
      response.writeHead(200, {
        "Content-Type": mime[extname(resolved)] ?? "application/octet-stream",
      });
      response.end(content);
    } catch {
      response.writeHead(404).end();
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("No local website port");
  base = `http://127.0.0.1:${address.port}${prefix}`;
});

test.afterAll(async () => {
  try {
    const runningServer = server;
    if (runningServer)
      await new Promise<void>((done, reject) =>
        runningServer.close((error) => (error ? reject(error) : done())),
      );
  } finally {
    if (directory) await rm(directory, { recursive: true, force: true });
  }
});

test("website fixture rejects symlinks that escape its root", async ({
  request,
}) => {
  const outside = join(directory, "outside.txt");
  await writeFile(outside, "synthetic private data");
  await symlink(outside, join(root, "outside.txt"));
  await symlink(directory, join(root, "outside-dir"));
  const sibling = join(directory, "site-other");
  await mkdir(sibling);
  await writeFile(join(sibling, "private.txt"), "synthetic private data");
  await symlink(join(sibling, "private.txt"), join(root, "sibling.txt"));
  await symlink(join(directory, "missing.txt"), join(root, "broken.txt"));
  for (const mount of [base, new URL("/", base).href]) {
    for (const path of [
      "outside.txt",
      "outside-dir/outside.txt",
      "sibling.txt",
      "broken.txt",
    ]) {
      const response = await request.get(`${mount}${path}`);
      expect(response.status()).toBe(404);
      expect(await response.text()).not.toContain("synthetic private data");
    }
  }
});

const locales = [
  ["index.html", "en", "zh-Hant.html", "zh-Hant"],
  ["zh-Hant.html", "zh-Hant", "zh-Hans.html", "zh-Hans"],
  ["zh-Hans.html", "zh-Hans", "ja.html", "ja"],
  ["ja.html", "ja", "index.html", "en"],
] as const;

test("localized website works at the custom-domain root", async ({ page }) => {
  const rootURL = new URL("/", base).href;
  const failures: string[] = [];
  page.on("response", (response) => {
    if (response.url().startsWith(rootURL) && response.status() >= 400)
      failures.push(`Local asset failed: ${response.status()}`);
  });
  for (const [file, locale, nextFile, nextLocale] of locales) {
    const response = await page.goto(
      locale === "en" ? rootURL : `${rootURL}${file}`,
    );
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    for (const selector of [".hero-visual img", ".management", ".mobile"]) {
      const image = page.locator(selector);
      await image.scrollIntoViewIfNeeded();
      await expect
        .poll(() =>
          image.evaluate(
            (node: HTMLImageElement) => node.complete && node.naturalWidth > 0,
          ),
        )
        .toBe(true);
    }
    await page.locator("summary").click();
    await page.locator(`.language-menu a[href="${nextFile}"]`).click();
    await expect(page).toHaveURL(`${rootURL}${nextFile}`);
    await expect(page.locator("html")).toHaveAttribute("lang", nextLocale);
  }
  expect(failures).toEqual([]);
});

for (const [file, locale, nextFile, nextLocale] of locales) {
  test(`static website ${locale} works under a Pages subpath`, async ({
    page,
  }, testInfo) => {
    const failures: string[] = [];
    page.on("pageerror", (error) => failures.push(error.name));
    page.on("request", (request) => {
      if (
        ["http:", "https:"].includes(new URL(request.url()).protocol) &&
        !request.url().startsWith(base)
      )
        failures.push("Unexpected non-local request");
    });
    page.on("response", (response) => {
      if (response.url().startsWith(base) && response.status() >= 400)
        failures.push(`Local asset failed: ${response.status()}`);
    });
    await page.goto(`${base}${file}`);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator("main h1")).toHaveCount(1);
    const logos = page.locator('.brand img[src="icon.svg"]');
    await expect(logos).toHaveCount(2);
    for (const logo of await logos.all()) {
      await expect
        .poll(() =>
          logo.evaluate(
            (node: HTMLImageElement) => node.complete && node.naturalWidth > 0,
          ),
        )
        .toBe(true);
    }
    await expect(
      page.locator(`.hero-visual img[src="images/home-${locale}.png"]`),
    ).toBeVisible();
    expect(await page.locator("pre code").innerText()).toBe(
      "cp .env.example .env\ndocker compose up --detach --wait\ndocker compose exec -T nexa-home /nexa-home healthcheck",
    );
    for (const width of [320, 390, 768, 930, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await layoutAndTargets(page);
      if (locale.startsWith("zh-") && [320, 390, 930, 1440].includes(width)) {
        const heading = await page.locator(".hero h1").evaluate((node) => ({
          height: node.getBoundingClientRect().height,
          lineHeight: Number.parseFloat(getComputedStyle(node).lineHeight),
        }));
        expect(heading.height).toBeLessThanOrEqual(heading.lineHeight * 2 + 1);
      }
      if (width === 320) {
        await page.locator("summary").click();
        await expect(
          page.locator(`.language-menu a[href="${nextFile}"]`),
        ).toBeInViewport();
        await layoutAndTargets(page);
        await page.locator("summary").click();
      }
      if (width === 930 && locale === "zh-Hant")
        await page.screenshot({
          path: testInfo.outputPath("landing-zh-Hant-930.png"),
          fullPage: true,
        });
      if (width === 390 || width === 1440) {
        await accessibility(page);
        if (locale === "en" || locale === "ja")
          await page.screenshot({
            path: testInfo.outputPath(`landing-${locale}-${width}.png`),
            fullPage: true,
          });
      }
    }
    await page.locator(".management").scrollIntoViewIfNeeded();
    for (const image of [".hero-visual img", ".management", ".mobile"]) {
      await expect
        .poll(() =>
          page
            .locator(image)
            .evaluate(
              (node: HTMLImageElement) =>
                node.complete && node.naturalWidth > 0,
            ),
        )
        .toBe(true);
    }
    const languageButton = page.locator("summary");
    await languageButton.scrollIntoViewIfNeeded();
    await languageButton.focus();
    await expect(languageButton).toBeFocused();
    await page.keyboard.press("Enter");
    await accessibility(page);
    const languages = page.locator(".language-menu a");
    await expect(languages).toHaveCount(4);
    await expect(
      page.locator('.language-menu a[aria-current="page"]'),
    ).toHaveCount(1);
    const nextLanguage = page.locator(`.language-menu a[href="${nextFile}"]`);
    await expect(nextLanguage).toBeInViewport();
    await nextLanguage.focus();
    await expect(nextLanguage).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(`${base}${nextFile}`);
    await expect(page.locator("html")).toHaveAttribute("lang", nextLocale);
    expect(failures).toEqual([]);
  });
}

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("language switching and quick start remain usable", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(base);
    await expect(page.locator("script")).toHaveCount(0);
    await page.locator("summary").click();
    await page.getByRole("link", { name: "日本語", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    await page.getByRole("link", { name: "はじめる", exact: true }).click();
    await expect(page).toHaveURL(`${base}ja.html#quick-start`);
  });
});
