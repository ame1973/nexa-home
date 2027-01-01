export type LinkMode = "primary" | "lan" | "wan" | "auto";
const key = "nexa.linkMode";

export function isLinkMode(value: string | null): value is LinkMode {
  return (
    value === "auto" ||
    value === "primary" ||
    value === "lan" ||
    value === "wan"
  );
}

export function readLinkMode(): LinkMode {
  try {
    const value = localStorage.getItem(key);
    return isLinkMode(value) ? value : "primary";
  } catch {
    return "primary";
  }
}

export function writeLinkMode(value: LinkMode) {
  try {
    // The preference is just a mode, never a URL or service identity.
    localStorage.setItem(key, value);
  } catch {
    // The mode remains usable in memory when browser storage is blocked.
  }
}
