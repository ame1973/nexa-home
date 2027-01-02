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
const analyticsSource = "https://static.cloudflareinsights.com/beacon.min.js";
const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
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

// Keep browser tests local while matching the page's deliberately allowed analytics script.
test.beforeEach(async ({ page }) => {
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1") {
      await route.continue();
    } else if (url.href === analyticsSource) {
      await route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: "",
      });
    } else {
      await route.abort();
    }
  });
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
    const canonical = `https://nexa.huanxiang.io/${locale === "en" ? "" : file}`;
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      canonical,
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      "content",
      canonical,
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      `https://nexa.huanxiang.io/images/share-${locale}.png`,
    );
    const share = await page.request.get(
      `${rootURL}images/share-${locale}.png`,
    );
    expect(share.status()).toBe(200);
    expect(share.headers()["content-type"]).toBe("image/png");
    const imageData = await share.body();
    expect(imageData.readUInt32BE(16)).toBe(1200);
    expect(imageData.readUInt32BE(20)).toBe(630);
    for (const selector of [
      ".hero-visual img",
      ".management",
      ".mobile",
      ".editor-mobile",
    ]) {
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
    await page.locator(".language > summary").click();
    await page.locator(`.language-menu a[href="${nextFile}"]`).click();
    await expect(page).toHaveURL(`${rootURL}${nextFile}`);
    await expect(page.locator("html")).toHaveAttribute("lang", nextLocale);
  }
  expect(failures).toEqual([]);
});

test("crawlers can retrieve robots and sitemap without relaxing the page CSP", async ({
  request,
}) => {
  const rootURL = new URL("/", base).href;
  const robots = await request.get(`${rootURL}robots.txt`);
  expect(robots.status()).toBe(200);
  expect(robots.headers()["content-type"]).toContain("text/plain");
  expect(await robots.text()).toContain(
    "Sitemap: https://nexa.huanxiang.io/sitemap.xml",
  );
  const sitemap = await request.get(`${rootURL}sitemap.xml`);
  expect(sitemap.status()).toBe(200);
  expect(sitemap.headers()["content-type"]).toContain("application/xml");
  expect(await sitemap.text()).toContain("https://nexa.huanxiang.io/ja.html");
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
        !request.url().startsWith(base) &&
        request.url() !== analyticsSource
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
    await expect(page.locator(".capability-grid article")).toHaveCount(6);
    await expect(page.locator(".capability-icon use")).toHaveCount(6);
    await expect(page.locator(".source-features li")).toHaveCount(4);
    await expect(page.locator(".source-features .catalog-feature")).toContainText(
      "700",
    );
    await expect(page.locator(".source-features h2")).not.toBeEmpty();
    await expect(page.locator(".source-features")).not.toContainText(
      /v?\d+\.\d+\.\d+/,
    );
    const answers = page.locator(".faq-list details");
    await expect(answers).toHaveCount(7);
    await expect(answers.locator("a")).toHaveCount(7);
    await expect(page.locator(".resource-links a")).toHaveCount(5);
    expect(
      await page
        .locator('a[href^="#"]')
        .evaluateAll((links) =>
          links
            .map((link) => link.getAttribute("href")?.slice(1))
            .filter((id) => !id || !document.getElementById(id)),
        ),
    ).toEqual([]);
    await expect(
      page.locator(`.hero-visual img[src="images/home-${locale}.png"]`),
    ).toBeVisible();
    const choices = page.locator("#layouts input");
    const preview = page.locator("#layouts figure:visible img");
    await expect(choices.first()).toBeChecked();
    await choices.first().focus();
    await page.keyboard.press("ArrowDown");
    await expect(choices.nth(1)).toBeChecked();
    await expect(preview).toHaveAttribute(
      "src",
      "images/layout-graphite-" + locale + ".png",
    );
    await page.keyboard.press("ArrowUp");
    await expect(choices.first()).toBeChecked();
    const quickStart = (await readFile(resolve("readme.md"), "utf8")).match(
      /```sh\n([\s\S]*?)\n```/,
    )?.[1];
    expect(quickStart).toBeTruthy();
    expect(await page.locator("pre code").innerText()).toBe(quickStart);
    for (const width of [320, 390, 768, 930, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await layoutAndTargets(page);
      const featureColumns = await page
        .locator(".source-features ul")
        .evaluate(
          (node) =>
            getComputedStyle(node).gridTemplateColumns.trim().split(/\s+/).length,
        );
      expect(featureColumns).toBe(width > 900 ? 2 : 1);
      if (width === 320) {
        await expect(page.locator(".mobile-nav")).toBeVisible();
        await expect(page.locator(".header-nav")).toBeHidden();
        await expect(page.locator(".mobile-nav a")).toHaveCount(4);
      }
      if (width === 1440) {
        await expect(page.locator(".header-nav")).toBeVisible();
        await expect(page.locator(".mobile-nav")).toBeHidden();
      }
      if (locale.startsWith("zh-") && [320, 390, 930, 1440].includes(width)) {
        const heading = await page.locator(".hero h1").evaluate((node) => ({
          height: node.getBoundingClientRect().height,
          lineHeight: Number.parseFloat(getComputedStyle(node).lineHeight),
        }));
        expect(heading.height).toBeLessThanOrEqual(heading.lineHeight * 2 + 1);
      }
      if (width === 320) {
        await page.locator(".language > summary").click();
        await expect(
          page.locator(`.language-menu a[href="${nextFile}"]`),
        ).toBeInViewport();
        await layoutAndTargets(page);
        await page.locator(".language > summary").click();
      }
      if (width === 930 && locale === "zh-Hant")
        await page.screenshot({
          path: testInfo.outputPath("landing-zh-Hant-930.png"),
          fullPage: true,
        });
      if (width === 390 || width === 1440) {
        for (const label of await page.locator("#layouts label").all()) {
          await label.click();
          await expect(preview).toHaveCount(1);
          await preview.scrollIntoViewIfNeeded();
          await expect
            .poll(() =>
              preview.evaluate((img: HTMLImageElement) => img.naturalWidth),
            )
            .toBe(1440);
        }
        await page.locator("#layouts label").first().click();
        await accessibility(page);
        if (locale === "en" || locale === "ja")
          await page.screenshot({
            path: testInfo.outputPath(`landing-${locale}-${width}.png`),
            fullPage: true,
          });
        if (locale === "zh-Hant")
          await page.locator("#capabilities").screenshot({
            path: testInfo.outputPath(`features-${locale}-${width}.png`),
          });
      }
    }
    await page.locator(".management").scrollIntoViewIfNeeded();
    for (const image of [
      ".hero-visual img",
      ".management",
      ".mobile",
      ".editor-mobile",
    ]) {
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
    await page.setViewportSize({ width: 320, height: 900 });
    const question = page.locator(".faq-list details").first();
    const answer = question.locator("p");
    const summary = question.locator("summary");
    await summary.scrollIntoViewIfNeeded();
    const target = await summary.boundingBox();
    expect(target?.height).toBeGreaterThanOrEqual(44);
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(question).toHaveAttribute("open", "");
    await expect(answer).toBeVisible();
    await accessibility(page);
    await page.keyboard.press("Enter");
    await expect(question).not.toHaveAttribute("open");
    const languageButton = page.locator(".language > summary");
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

test("motion respects browser preferences without hiding content", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(base);
  await expect(page.locator("#capabilities h2")).toBeVisible();
  const animation = () =>
    page
      .locator(".hero-visual")
      .evaluate((node) => getComputedStyle(node, "::before").animationName);
  const animationOf = (selector: string) =>
    page
      .locator(selector)
      .evaluate((node) => getComputedStyle(node).animationName);
  expect(await animation()).toBe("none");
  for (const selector of [
    ".hero-copy",
    ".hero-visual img",
    ".capability-grid",
    ".showcase .mobile",
  ])
    expect(await animationOf(selector)).toBe("none");
  expect(
    await page
      .locator(".button-primary")
      .evaluate((node) => getComputedStyle(node).transitionDuration),
  ).toBe("0s");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(animation).toBe("orbit");
  await expect.poll(() => animationOf(".hero-copy")).toBe("introduce");
  await expect.poll(() => animationOf(".hero-visual img")).toBe("settle");
  await page.locator(".language > summary").click();
  await expect.poll(() => animationOf(".language-menu")).toBe("open-menu");
  await expect(page.locator(".language-menu a").first()).toBeVisible();
  if (await page.evaluate(() => CSS.supports("animation-timeline: view()"))) {
    await expect.poll(() => animationOf(".capability-grid")).toBe("reveal");
    await expect.poll(() => animationOf(".showcase .mobile")).toBe("reveal");
  }
});

test("website CSP blocks injected scripts, handlers and off-origin requests", async ({
  page,
}) => {
  let hits = 0;
  const probe = createServer((_request, response) => {
    hits++;
    response.writeHead(204).end();
  });
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const address = probe.address();
  if (!address || typeof address === "string")
    throw new Error("No local probe port");
  try {
    await page.addInitScript(() => {
      const state = window as Window & {
        siteCSPViolations?: string[];
        siteCSPExecuted?: boolean;
      };
      state.siteCSPViolations = [];
      state.siteCSPExecuted = false;
      window.addEventListener("securitypolicyviolation", (event) => {
        state.siteCSPViolations?.push(event.effectiveDirective);
      });
    });
    await page.goto(base);
    await page.evaluate((port) => {
      const image = document.createElement("img");
      image.setAttribute("onerror", "window.siteCSPExecuted = true");
      image.src = `http://127.0.0.1:${port}/probe.png`;
      document.body.append(image);
      const script = document.createElement("script");
      script.textContent = "window.siteCSPExecuted = true";
      document.body.append(script);
    }, address.port);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const violations =
            (window as Window & { siteCSPViolations?: string[] })
              .siteCSPViolations ?? [];
          return ["img-src", "script-src-attr", "script-src-elem"].every(
            (name) => violations.includes(name),
          );
        }),
      )
      .toBe(true);
    expect(
      await page.evaluate(
        () =>
          (window as Window & { siteCSPExecuted?: boolean }).siteCSPExecuted,
      ),
    ).toBe(false);
    expect(hits).toBe(0);
  } finally {
    await new Promise<void>((done, reject) =>
      probe.close((error) => (error ? reject(error) : done())),
    );
  }
});

test("landscape and enlarged text keep the new content usable", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${base}zh-Hant.html`);
  await writeFile(join(root, "test-zoom.css"), "html { font-size: 200%; }");
  await page.addStyleTag({ url: `${base}test-zoom.css` });
  for (const viewport of [
    { width: 375, height: 812 },
    { width: 667, height: 375 },
  ]) {
    await page.setViewportSize(viewport);
    await page.locator(".hero h1").scrollIntoViewIfNeeded();
    await layoutAndTargets(page);
    await page.locator("#capabilities").scrollIntoViewIfNeeded();
    await layoutAndTargets(page);
    const question = page.locator(".faq-list details").first();
    await question.locator("summary").scrollIntoViewIfNeeded();
    if ((await question.getAttribute("open")) === null)
      await question.locator("summary").click();
    await expect(question.locator("p")).toBeVisible();
    await layoutAndTargets(page);
    if (viewport.width <= 600) {
      const language = page.locator(".language > summary");
      await language.scrollIntoViewIfNeeded();
      await language.click();
      const menu = await page.locator(".language-menu").boundingBox();
      const navigation = await page.locator(".mobile-nav").boundingBox();
      expect(menu).not.toBeNull();
      expect(navigation).not.toBeNull();
      expect(navigation!.y).toBeGreaterThanOrEqual(menu!.y + menu!.height - 1);
      await layoutAndTargets(page);
      await language.click();
    }
  }
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("language switching and quick start remain usable", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(base);
    await expect(page.locator("script")).toHaveCount(1);
    await expect(page.locator("script")).toHaveAttribute(
      "src",
      analyticsSource,
    );
    await page.locator('a[href="#layouts"]').click();
    await page.locator('label[for="layout-dune"]').click();
    await expect(page.locator("#layouts figure:visible img")).toHaveAttribute(
      "src",
      "images/layout-dune-en.png",
    );
    const question = page.locator(".faq-list details").first();
    await question.locator("summary").click();
    await expect(question.locator("p")).toBeVisible();
    await page.locator(".language > summary").click();
    await page.getByRole("link", { name: "日本語", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    await page.getByRole("link", { name: "はじめる", exact: true }).click();
    await expect(page).toHaveURL(`${base}ja.html#quick-start`);
  });
});
