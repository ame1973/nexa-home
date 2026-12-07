import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "@/app/preferences";
import { Button } from "@/components/ui/button";
import {
  backupDay as day,
  backupReminderKey,
  readBackupReminder,
} from "@/lib/backup-reminder";

function relativeTime(time: number, now: number, locale: string) {
  const elapsed = Math.max(0, now - time);
  const [unit, length] =
    elapsed >= day
      ? (["day", day] as const)
      : elapsed >= 60 * 60 * 1000
        ? (["hour", 60 * 60 * 1000] as const)
        : elapsed >= 60 * 1000
          ? (["minute", 60 * 1000] as const)
          : (["second", 1000] as const);
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
    -Math.floor(elapsed / length),
    unit,
  );
}

export function BackupReminder({
  link = false,
  writeFailed = false,
}: {
  link?: boolean;
  writeFailed?: boolean;
}) {
  const { t, locale } = useI18n();
  const [now, setNow] = useState(Date.now);
  const [reminder, setReminder] = useState(() => readBackupReminder());
  useEffect(() => {
    const update = () => {
      const next = Date.now();
      setNow(next);
      setReminder(readBackupReminder(next));
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === backupReminderKey || event.key === null) update();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", update);
    const timer = window.setInterval(update, 60_000);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", update);
      window.clearInterval(timer);
    };
  }, []);
  const unavailable = writeFailed || reminder.kind === "unavailable";
  return (
    <aside
      className={`notice${link ? " mb-5" : ""}`}
      aria-label={t("backupReminderTitle")}
    >
      <strong>{t("backupReminderTitle")}</strong>
      {unavailable ? (
        <p className="mt-2">{t("backupReminderUnavailable")}</p>
      ) : reminder.kind === "recorded" ? (
        <>
          <p className="mt-2">
            {t("backupReminderLast")}{" "}
            <bdi>{relativeTime(reminder.time, now, locale)}</bdi> (
            <time dateTime={new Date(reminder.time).toISOString()}>
              <bdi>{new Date(reminder.time).toLocaleString(locale)}</bdi>
            </time>
            )
          </p>
          {now - reminder.time >= 30 * day && (
            <p className="mt-2">{t("backupReminderDue")}</p>
          )}
        </>
      ) : (
        <p className="mt-2">{t("backupReminderEmpty")}</p>
      )}
      <p className="mt-2">{t("backupReminderHint")}</p>
      {link && (
        <Button className="mt-3" variant="outline" asChild>
          <Link to="/admin/backup">{t("backupReminderAction")}</Link>
        </Button>
      )}
    </aside>
  );
}
