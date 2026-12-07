import { test, expect, backup, loginAPI, post } from "./fixtures";
import { fixtureId } from "../apps/web/src/test/fixtures";

const examples = [
  ["Jellyfin", "Films and series", "film", "#7665BE"],
  ["Immich", "Photos and memories", "images", "#B87569"],
  ["Navidrome", "Your music library", "music", "#876BA6"],
  ["Audiobookshelf", "Books and podcasts", "book-open", "#B28A56"],
  ["Home Assistant", "A smarter home", "house", "#498B8A"],
  ["AdGuard Home", "Network protection", "shield", "#638C71"],
  ["Zigbee2MQTT", "Connected devices", "radio", "#B58A54"],
  ["Uptime Kuma", "Service monitoring", "monitor", "#6C8F87"],
  ["Synology Drive", "Files and backups", "cloud", "#6283B6"],
  ["Paperless-ngx", "Documents in order", "files", "#AC8064"],
  ["Gitea", "Projects and code", "code", "#7A9266"],
  ["Grafana", "System overview", "database", "#B26C5B"],
] as const;

test("capture the real application with synthetic services for the website", async ({
  page,
  app,
}, testInfo) => {
  const csrf = await loginAPI(page, app);
  const data = backup(examples.length);
  data.settings = {
    ...data.settings,
    siteSubtitle: "Your services, all in one place.",
  };
  data.categories = [
    {
      ...data.categories[0]!,
      id: fixtureId(1),
      name: "Media",
      icon: "film",
      position: 0,
    },
    {
      ...data.categories[0]!,
      id: fixtureId(2),
      name: "Home & network",
      icon: "house",
      position: 1,
    },
    {
      ...data.categories[0]!,
      id: fixtureId(3),
      name: "Workspace",
      icon: "folder",
      position: 2,
    },
  ];
  data.services = data.services.map((service, index) => {
    const [name, description, iconValue, color] = examples[index]!;
    return {
      ...service,
      name,
      description,
      iconValue,
      color,
      categoryId: fixtureId(Math.floor(index / 4) + 1),
      isFavorite: [0, 1, 4, 9].includes(index),
      tagIds: [],
    };
  });
  data.tags = [];
  const validated = await post(
    page.request,
    app,
    "/admin/backup/validate",
    data,
    csrf,
  );
  expect(validated.status()).toBe(200);
  const { importToken } = (await validated.json()) as { importToken: string };
  const restored = await post(
    page.request,
    app,
    "/admin/backup/commit",
    { importToken, replace: true },
    csrf,
  );
  expect(restored.status()).toBe(200);

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("nexa.theme", "dark"));
  await page.goto(app.url);
  await expect(page.locator(".service-tile")).toHaveCount(16);
  await page.getByRole("searchbox").fill("Paperless");
  await expect(
    page.getByRole("status").filter({ hasText: "1 results" }),
  ).toBeVisible();
  await page.getByRole("searchbox").fill("");
  await expect(page.locator(".service-tile")).toHaveCount(16);

  for (const locale of ["en", "zh-Hant", "zh-Hans", "ja"]) {
    await page.evaluate(
      (value) => localStorage.setItem("nexa.locale", value),
      locale,
    );
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(app.url);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator(".service-tile")).toHaveCount(16);
    await page.screenshot({ path: testInfo.outputPath(`home-${locale}.png`) });

    await page.goto(`${app.url}/admin?view=services`);
    await expect(
      page.getByRole("link", { name: "Jellyfin", exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath(`management-${locale}.png`),
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(app.url);
    await expect(page.locator(".service-tile")).toHaveCount(16);
    await page.screenshot({
      path: testInfo.outputPath(`home-mobile-${locale}.png`),
    });
  }
});
