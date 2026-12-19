import icons from "./service-icons.json";

const byIcon = new Map<string, { id: string; iconFile: string | null }>(
  Object.entries(icons),
);

export const catalogIcon = (name: string) => byIcon.get(name);
export const isCatalogIcon = (name: string) => name.startsWith("catalog-");
