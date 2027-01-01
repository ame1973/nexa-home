import { expect, it } from "vitest";
import { catalogIcon, isCatalogIcon } from "./catalog-logos";
import catalogEntries from "./service-catalog.json";
import { type ServicePreset } from "./service-presets";

const servicePresets = catalogEntries.apps as readonly ServicePreset[];

it("matches every catalog logo in the full catalog", () => {
  for (const preset of servicePresets) {
    expect(catalogIcon(preset.icon), preset.id).toEqual({
      id: preset.id,
      iconFile: preset.iconFile,
    });
  }
});

it("keeps unknown and inherited keys out of the catalog", () => {
  expect(isCatalogIcon("catalog-unknown")).toBe(true);
  expect(isCatalogIcon("server")).toBe(false);
  expect(catalogIcon("catalog-unknown")).toBeUndefined();
  expect(catalogIcon("catalog-toString")).toBeUndefined();
  expect(catalogIcon("catalog-__proto__")).toBeUndefined();
  expect(catalogIcon("server")).toBeUndefined();
});
