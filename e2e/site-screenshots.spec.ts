import { test, expect, backup, loginAPI, post } from "./fixtures";
import { fixtureId } from "../apps/web/src/test/fixtures";
import catalog from "../apps/web/src/lib/service-catalog.json" with { type: "json" };

const examples = [
  ["jellyfin", "Films and series", "#AFA5FF"],
  ["immich", "Photos and memories", "#F6BBAB"],
  ["musicbrainz", "Music metadata", "#ECE4F9"],
  ["calibreweb", "Digital library", "#F3D8B4"],
  ["kavita", "Comics and books", "#48838D"],
  ["plex", "Media server", "#AC7345"],
  ["homeassistant", "A smarter home", "#498B8A"],
  ["adguardhome", "Network protection", "#638C71"],
  ["zigbee2mqtt", "Connected devices", "#B58A54"],
  ["uptimekuma", "Service monitoring", "#6C8F87"],
  ["pihole", "DNS filtering", "#A35779"],
  ["tailscale", "Private network", "#516784"],
  ["synologydrive", "Files and backups", "#6283B6"],
  ["paperlessngx", "Documents in order", "#AC8064"],
  ["gitea", "Projects and code", "#D4EACA"],
  ["nextcloud", "Shared files", "#4A80C5"],
  ["vikunja", "Tasks and projects", "#7D70C5"],
  ["grafana", "System overview", "#B26C5B"],
] as const;

const localizedExamples = {
  en: {
    subtitle: "Your services, all in one place.",
    categories: ["Media", "Home & network", "Workspace"],
    descriptions: examples.map(([, description]) => description),
  },
  "zh-Hant": {
    subtitle: "所有服務，盡在同一個地方。",
    categories: ["影音娛樂", "居家與網路", "工作空間"],
    descriptions: [
      "電影與影集",
      "相片與回憶",
      "音樂資料庫",
      "數位圖書館",
      "漫畫與電子書",
      "媒體伺服器",
      "智慧家庭",
      "網路防護",
      "連線裝置",
      "服務監控",
      "DNS 過濾",
      "私人網路",
      "檔案與備份",
      "文件管理",
      "專案與程式碼",
      "共享檔案",
      "任務與專案",
      "系統概況",
    ],
  },
  "zh-Hans": {
    subtitle: "所有服务，尽在同一个地方。",
    categories: ["影音娱乐", "家居与网络", "工作空间"],
    descriptions: [
      "电影与剧集",
      "照片与回忆",
      "音乐数据库",
      "数字图书馆",
      "漫画与电子书",
      "媒体服务器",
      "智能家居",
      "网络防护",
      "连接设备",
      "服务监控",
      "DNS 过滤",
      "私人网络",
      "文件与备份",
      "文档管理",
      "项目与代码",
      "共享文件",
      "任务与项目",
      "系统概览",
    ],
  },
  ja: {
    subtitle: "すべてのサービスを、ひとつの場所に。",
    categories: ["メディア", "ホームとネットワーク", "ワークスペース"],
    descriptions: [
      "映画とドラマ",
      "写真と思い出",
      "音楽データベース",
      "電子図書館",
      "漫画と電子書籍",
      "メディアサーバー",
      "スマートホーム",
      "ネットワーク保護",
      "接続デバイス",
      "サービス監視",
      "DNS フィルター",
      "プライベートネットワーク",
      "ファイルとバックアップ",
      "文書の管理",
      "プロジェクトとコード",
      "共有ファイル",
      "タスクとプロジェクト",
      "システムの概要",
    ],
  },
} as const;

test("capture the real application with synthetic services for the website", async ({
  page,
  app,
}, testInfo) => {
  test.setTimeout(90_000);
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
    const [id, description, color] = examples[index]!;
    const preset = catalog.apps.find((app) => app.id === id);
    if (!preset) throw new Error("Missing screenshot preset " + id);
    const { name, icon: iconValue } = preset;
    return {
      ...service,
      name,
      description,
      iconValue,
      color,
      links: service.links.map((link) => ({
        ...link,
        url: `https://${name.toLowerCase().replaceAll(" ", "-")}.example.test`,
      })),
      categoryId: fixtureId(Math.floor(index / 6) + 1),
      isFavorite: [0, 1, 6, 7, 12, 14].includes(index),
      tagIds: index % 3 === 0 ? [fixtureId(10)] : [],
    };
  });
  data.tags = [{ ...data.tags[0]!, name: "NAS" }];

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  const appearance = async (preset: string, mode: "dark" | "light") => {
    await page.evaluate(
      ({ preset, mode }) => {
        localStorage.setItem("nexa.theme", mode);
        localStorage.setItem(
          "nexa.personalAppearance",
          JSON.stringify({
            themePreset: preset,
            layoutPreset: preset,
            customTheme: null,
            customCSS: "",
          }),
        );
      },
      { preset, mode },
    );
  };
  const capture = async (name: string) => {
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    // Wait for the same lazy-loaded logos as the service preset picker.
    await page
      .locator('img[src^="/service-catalog/"]')
      .evaluateAll(async (logos) => {
        await Promise.all(
          logos.map((logo) => {
            const image = logo as HTMLImageElement;
            image.loading = "eager";
            return image.decode();
          }),
        );
      });
    await page.screenshot({
      path: testInfo.outputPath(name),
      animations: "disabled",
    });
  };
  await page.goto(app.url);

  for (const [locale, content] of Object.entries(localizedExamples)) {
    data.settings.siteSubtitle = content.subtitle;
    data.categories.forEach((category, index) => {
      category.name = content.categories[index]!;
    });
    data.services.forEach((service, index) => {
      service.description = content.descriptions[index]!;
    });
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
    await page.evaluate(
      (value) => localStorage.setItem("nexa.locale", value),
      locale,
    );
    await appearance("future-glass", "dark");
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(app.url);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator(".service-tile")).toHaveCount(
      examples.length + 6,
    );
    await expect(
      page.locator('.service-tile img[src^="/service-catalog/"]'),
    ).toHaveCount(examples.length + 6);
    await expect(page.getByText(content.subtitle)).toBeVisible();
    if (locale === "en") {
      await page.getByRole("searchbox").fill("Paperless");
      await expect(
        page.getByRole("status").filter({ hasText: "1 results" }),
      ).toBeVisible();
      await page.getByRole("searchbox").fill("");
      await expect(page.locator(".service-tile")).toHaveCount(
        examples.length + 6,
      );
      await page.locator("main h1").click();
    }
    await capture(`home-${locale}.png`);
    await page.setViewportSize({ width: 1200, height: 630 });
    await capture(`share-${locale}.png`);

    await page.setViewportSize({ width: 1440, height: 1000 });
    for (const [layout, mode] of [
      ["graphite", "dark"],
      ["forest", "light"],
      ["dune", "light"],
      ["tide", "dark"],
    ] as const) {
      await appearance(layout, mode);
      await page.goto(app.url);
      await expect(page.locator("html")).toHaveAttribute(
        "data-layout-preset",
        layout,
      );
      await expect(page.locator(".service-tile")).toHaveCount(
        examples.length + 6,
      );
      await capture(`layout-${layout}-${locale}.png`);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await capture(`home-mobile-${locale}.png`);

    await appearance("future-glass", "light");
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`${app.url}/admin`);
    await expect(page.locator(".dashboard-stats a")).toHaveCount(3);
    await expect(
      page.getByRole("link", { name: "Jellyfin", exact: true }),
    ).toBeVisible();
    await capture(`management-${locale}.png`);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${app.url}/admin/services/${data.services[0]!.id}`);
    await expect(page.locator(".preview-pane")).toContainText("Jellyfin");
    await expect(page.locator(".section-links button")).toHaveCount(6);
    await capture(`editor-mobile-${locale}.png`);
  }
});
