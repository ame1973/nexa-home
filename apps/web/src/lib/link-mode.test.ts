import { expect, it, vi } from "vitest";
import { readLinkMode, writeLinkMode } from "./link-mode";

it("keeps only a valid mode and never requires browser storage", () => {
  localStorage.setItem("nexa.linkMode", "https://secret.example");
  expect(readLinkMode()).toBe("primary");
  writeLinkMode("wan");
  expect(readLinkMode()).toBe("wan");
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  expect(readLinkMode()).toBe("primary");
  expect(() => writeLinkMode("lan")).not.toThrow();
});
