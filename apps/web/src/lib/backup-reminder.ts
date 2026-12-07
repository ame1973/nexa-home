import { persist } from "@/lib/themes";

export const backupReminderKey = "nexa.lastConfigurationBackupDownload";
export const backupDay = 24 * 60 * 60 * 1000;

type Reminder =
  { kind: "none" | "unavailable" } | { kind: "recorded"; time: number };

export function readBackupReminder(now = Date.now()): Reminder {
  try {
    const value = localStorage.getItem(backupReminderKey);
    if (!value || !/^[1-9]\d{0,15}$/.test(value)) return { kind: "none" };
    const time = Number(value);
    if (!Number.isSafeInteger(time) || time > now) return { kind: "none" };
    return { kind: "recorded", time };
  } catch {
    return { kind: "unavailable" };
  }
}

export function recordBackupDownload(): boolean {
  return persist(backupReminderKey, String(Date.now()));
}
