import { expect, it, vi } from "vitest";
import { act, screen, within } from "@testing-library/react";
import { PreferencesProvider } from "@/app/preferences";
import { renderRoutes } from "@/test/render";
import { BackupReminder } from "./backup-reminder";
import { backupReminderKey, readBackupReminder } from "@/lib/backup-reminder";

const day = 24 * 60 * 60 * 1000;
function renderReminder() {
  return renderRoutes([
    {
      path: "/",
      element: (
        <PreferencesProvider>
          <BackupReminder link />
        </PreferencesProvider>
      ),
    },
  ]);
}

it("rejects malformed and future timestamps without trusting browser data", () => {
  const now = Date.now();
  for (const value of [
    "",
    "0",
    "-1",
    "1.5",
    "2020-01-01",
    "9999999999999999",
    String(now + 60_000),
  ]) {
    localStorage.setItem(backupReminderKey, value);
    expect(readBackupReminder(now)).toEqual({ kind: "none" });
  }
  localStorage.setItem(backupReminderKey, String(now - day));
  expect(readBackupReminder(now)).toEqual({
    kind: "recorded",
    time: now - day,
  });
  const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  expect(readBackupReminder(now)).toEqual({ kind: "unavailable" });
  spy.mockRestore();
});

it("shows the last local download start and reminds after 30 days", () => {
  localStorage.setItem(backupReminderKey, String(Date.now() - 31 * day));
  renderReminder();
  const reminder = screen.getByRole("complementary", {
    name: "Backup reminder",
  });
  expect(within(reminder).getByText(/31 days ago/)).toBeVisible();
  expect(within(reminder).getByText(/at least 30 days/)).toBeVisible();
  expect(within(reminder).getByText(/cannot verify/)).toBeVisible();
  expect(
    within(reminder).getByRole("link", { name: "Open backup" }),
  ).toHaveAttribute("href", "/admin/backup");
  localStorage.setItem(backupReminderKey, String(Date.now() - day));
  act(() =>
    window.dispatchEvent(
      new StorageEvent("storage", { key: backupReminderKey }),
    ),
  );
  expect(within(reminder).getByText(/yesterday/)).toBeVisible();
  expect(
    within(reminder).queryByText(/at least 30 days/),
  ).not.toBeInTheDocument();
});

it("shows an honest fallback when browser storage is unavailable", () => {
  const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  renderReminder();
  expect(screen.getByText(/could not store or read/)).toBeVisible();
  spy.mockRestore();
});
