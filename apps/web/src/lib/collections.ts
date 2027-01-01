import { boardKey } from "./boards";
const publicKey = "nexa.collapsedCollections";
const privateKey = "nexa.privateCollapsedCollections";
const collectionID =
  /^(favorites|other|[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/;

type AccessMode = "public" | "private";

export function clearPublicCollections() {
  try {
    localStorage.removeItem(publicKey);
    localStorage.removeItem(boardKey);
  } catch {
    /* Storage may be unavailable. */
  }
}
export function clearPrivateCollections() {
  try {
    sessionStorage.removeItem(privateKey);
  } catch {
    /* Storage may be unavailable. */
  }
}
export function readCollapsed(
  mode: AccessMode,
  allowed: Set<string>,
): Set<string> {
  if (mode === "private") return new Set();
  try {
    const raw = localStorage.getItem(publicKey);
    if (!raw || raw.length > 220_000) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(
      parsed
        .filter(
          (value): value is string =>
            typeof value === "string" &&
            collectionID.test(value) &&
            allowed.has(value),
        )
        .slice(-5002),
    );
  } catch {
    return new Set();
  }
}
export function writeCollapsed(mode: AccessMode, values: Set<string>) {
  try {
    if (mode === "private") {
      clearPublicCollections();
      clearPrivateCollections();
    } else {
      localStorage.setItem(publicKey, JSON.stringify([...values]));
    }
  } catch {
    // Unavailable browser storage does not prevent using the controls.
  }
}
