import { test, expect, seed, backup, loginUI } from "./fixtures";
import { filterServices, searchIndex } from "../apps/web/src/lib/search";

test("catalog logos render without loading the full catalog on the homepage", { tag: "@smoke" }, async ({ page, app, browser }) => {
  await loginUI(page, app);
  await page.goto(`${app.url}/admin/services/new`);
  await page.getByRole("button", { name: "Browse self-hosted apps" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("searchbox", { name: "Search" }).fill("jellyfin");
  await dialog.getByRole("button", { name: /^Jellyfin/ }).click();
  await expect(page.getByLabel("Primary URL", { exact: true })).toHaveValue("");
  await page.getByLabel("Primary URL", { exact: true }).fill(`${app.url}/healthz`);
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Services", exact: true })).toBeVisible();

  const visitor = await browser.newContext({ locale: "en-US" });
  try {
    const home = await visitor.newPage();
    await home.goto(app.url);
    await expect(home.getByRole("heading", { name: "Jellyfin", exact: true })).toBeVisible();
    const logo = home.locator('img[src="/service-catalog/jellyfin/logo.svg"]').first();
    await expect(logo).toBeVisible();
    await expect.poll(() => logo.evaluate((element) =>
      element instanceof HTMLImageElement && element.complete && element.naturalWidth > 0,
    )).toBe(true);
    const scripts = await home.evaluate(() =>
      performance.getEntriesByType("resource")
        .filter((entry) => new URL(entry.name).pathname.endsWith(".js"))
        .map((entry) => ({
          path: new URL(entry.name).pathname,
          bytes: (entry as PerformanceResourceTiming).decodedBodySize,
        })),
    );
    const bytes = scripts.reduce((sum, script) => sum + script.bytes, 0);
    expect(bytes).toBeGreaterThan(0);
    expect(bytes).toBeLessThan(1_200_000);
    expect(scripts.some((script) => script.path.includes("/service-editor-"))).toBe(false);
    console.log(`Initial JavaScript: ${bytes} bytes`);
  } finally {
    await visitor.close();
  }
});

test("1000-service search measures real input-to-paint p95 without per-keystroke requests", async ({
  page,
  app,
  browser,
}, testInfo) => {
  await seed(page, app, 1000);
  await page.goto(app.url);
  const search = page.getByRole("searchbox", { name: "Search", exact: true });
  await expect(search).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("1000 services");
  let requests = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/")) requests++;
  });
  await page.evaluate(() => {
    const state = window as Window & { nexaLongTasks?: number[] };
    state.nexaLongTasks = [];
    new PerformanceObserver((list) => {
      state.nexaLongTasks?.push(
        ...list.getEntries().map((entry) => entry.duration),
      );
    }).observe({ type: "longtask" });
  });
  const fixture = backup(1000);
  const index = searchIndex(fixture);
  const samples: number[] = [];
  const terms = [
    "Service 99",
    "Jellyfin",
    "家庭",
    "AdGuard",
    "Home Assistant",
    "[literal]",
  ];
  for (let iteration = 0; iteration < 30; iteration++) {
    const term = terms[iteration % terms.length]!;
    const count = filterServices(index, term).length;
    await search.fill("");
    await expect(page.getByRole("status")).toHaveText("1000 services");
    await page.evaluate(
      ({ term, count }) => {
        const input = document.querySelector<HTMLInputElement>(
          'input[type="search"]',
        )!;
        const state = window as Window & { nexaSample?: number | null };
        state.nexaSample = null;
        input.addEventListener(
          "input",
          () => {
            const started = performance.now();
            const observer = new MutationObserver(() => {
              const status =
                document.querySelector('[role="status"]')?.textContent;
              const highlights = Array.from(
                document.querySelectorAll(".collection-results mark"),
                (mark) => mark.textContent?.toLowerCase(),
              );
              const terms = term.toLowerCase().trim().split(/\s+/u);
              if (
                status === `${count} results` &&
                (count === 0 || terms.every((word) => highlights.includes(word)))
              ) {
                observer.disconnect();
                requestAnimationFrame(() =>
                  requestAnimationFrame(() => {
                    state.nexaSample = performance.now() - started;
                  }),
                );
              }
            });
            observer.observe(document.querySelector("main")!, {
              childList: true,
              subtree: true,
              characterData: true,
            });
          },
          { once: true, capture: true },
        );
      },
      { term, count },
    );
    await search.fill(term);
    await page.waitForFunction(
      () =>
        typeof (window as Window & { nexaSample?: number | null })
          .nexaSample === "number",
    );
    samples.push(
      await page.evaluate(
        () => (window as Window & { nexaSample?: number }).nexaSample!,
      ),
    );
  }
  samples.sort((a, b) => a - b);
  const tasks = await page.evaluate(
    () => (window as Window & { nexaLongTasks?: number[] }).nexaLongTasks ?? [],
  );
  const result = {
    services: 1000,
    samples: samples.length,
    metric:
      "native input event to a painted matching result, two animation frames after DOM commit",
    p50Ms: samples[Math.ceil(samples.length * 0.5) - 1]!,
    p95Ms: samples[Math.ceil(samples.length * 0.95) - 1]!,
    maxMs: samples.at(-1)!,
    longTaskCount: tasks.length,
    maxLongTaskMs: Math.max(0, ...tasks),
    apiRequestsDuringFiltering: requests,
    browser: browser.version(),
    viewport: page.viewportSize(),
  };
  await testInfo.attach("search-performance.json", {
    body: JSON.stringify(result, null, 2),
    contentType: "application/json",
  });
  console.log("Search performance:", JSON.stringify(result));
  expect(requests).toBe(0);
  expect(result.p95Ms).toBeLessThan(150);
  expect(result.maxLongTaskMs).toBeLessThan(200);
});

test("5000-service management loads every page without losing entries", async ({
  page,
  app,
}) => {
  await seed(page, app, 5000);
  const samples: number[] = [];
  for (let iteration = 0; iteration < 3; iteration++) {
    const ids = new Set<string>();
    const started = performance.now();
    for (let number = 1; number <= 25; number++) {
      const response = await page.request.get(
        `${app.url}/api/v1/admin/services?page=${number}&pageSize=200`,
      );
      expect(response.status()).toBe(200);
      const result = (await response.json()) as {
        total: number;
        items: { id: string }[];
      };
      expect(result.total).toBe(5000);
      expect(result.items).toHaveLength(200);
      for (const item of result.items) ids.add(item.id);
    }
    samples.push(performance.now() - started);
    expect(ids.size).toBe(5000);
  }
  samples.sort((a, b) => a - b);
  console.log(
    "Management pagination performance:",
    JSON.stringify({
      services: 5000,
      pages: 25,
      samples: samples.length,
      medianMs: samples[1],
    }),
  );
  const pages: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/api/v1/admin/services")
      pages.push(url.searchParams.get("page") + "/" + url.searchParams.get("pageSize"));
    if (url.pathname === "/api/v1/public/bootstrap") pages.push("bootstrap");
  });
  await page.goto(`${app.url}/admin?view=services`);
  await expect(page.getByRole("status")).toHaveText("5000 services");
  await expect(page.locator("table tbody tr")).toHaveCount(50);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Page 2 of 100", { exact: true })).toBeVisible();
  await expect(page.locator("table tbody tr")).toHaveCount(50);
  expect(pages.slice(0, 2)).toEqual(["1/50", "2/50"]);
  expect(pages).not.toContain("bootstrap");
  expect(pages.length).toBeLessThanOrEqual(3);
});
