import logoFiles from "./catalog-logos.json";

const prefix = "catalog-";
const logos: Readonly<Record<string, string | null>> = logoFiles;

export const isCatalogIcon = (name: string) => name.startsWith(prefix);

export function catalogIcon(name: string) {
  if (!isCatalogIcon(name)) return undefined;
  const id = name.slice(prefix.length);
  if (!Object.hasOwn(logos, id)) return undefined;
  const iconFile = logos[id];
  return iconFile === undefined ? undefined : { id, iconFile };
}
