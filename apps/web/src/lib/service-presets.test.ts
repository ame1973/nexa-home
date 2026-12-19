import { catalogIcon } from "./service-icons";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import catalogEntries from "./service-catalog.json";
import { localeRegistry, type Locale } from "@/test/locales";
import { servicePresets, type ServiceCategoryDescriptionKey } from "./service-presets";

it("keeps the full catalog searchable with unique IDs and bundled logo records", () => {
  expect(servicePresets.length).toBeGreaterThan(650);
  expect(servicePresets.filter((preset) => preset.description.startsWith("serviceDesc"))).toHaveLength(22);
  expect(new Set(servicePresets.map((preset) => preset.id)).size).toBe(
    servicePresets.length,
  );
  const iconNames = new Set(catalogEntries.apps.map((entry) => entry.icon));
  for (const preset of servicePresets) {
    expect(iconNames.has(preset.icon), preset.id).toBe(true);
    expect(preset.name.trim(), preset.id).not.toBe("");
    expect(preset.website, preset.id).toMatch(/^https?:\/\//);
    expect(["open-source", "commercial", "unverified"]).toContain(
      preset.licenseKind,
    );
    expect(preset.iconFile, preset.id).not.toBeNull();
  }
  for (const preset of servicePresets) {
    const iconPath = resolve("public", "service-catalog", preset.id, preset.iconFile ?? "");
    expect(existsSync(iconPath), preset.id).toBe(true);
  }
});

it.each(Object.entries(localeRegistry))(
  "%s provides localized descriptions for all catalog entries",
  (locale, definition) => {
    for (const preset of servicePresets) {
      const description =
        preset.descriptions[locale as Locale] ??
        (preset.description.startsWith("preset")
          ? definition.messages[preset.description as ServiceCategoryDescriptionKey]
          : undefined);
      expect(description, preset.id).toBeTruthy();
      expect(description, preset.id).not.toMatch(/serviceDesc[A-Z]/);
    }
  },
);

it("keeps the homepage icon index in sync with editor presets", () => {
  for (const { icon, id, iconFile } of servicePresets)
    expect(catalogIcon(icon)).toEqual({ id, iconFile });
  expect(catalogIcon("catalog-missing")).toBeUndefined();
});
