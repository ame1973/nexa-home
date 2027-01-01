import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useI18n } from "@/app/preferences";
import { api } from "@/lib/api/client";
import {
  ConfirmDialog,
  ErrorState,
  PageHeading,
  Pending,
} from "@/components/common";
import { Button } from "@/components/ui/button";

export function NotificationsPage() {
  const { t, locale } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const status = useQuery({
    queryKey: ["admin", "notifications"],
    queryFn: ({ signal }) => api.notifications(signal),
    refetchInterval: 5_000,
  });
  const data = status.data;
  return (
    <>
      <PageHeading
        title={t("notifications")}
        description={t("notificationIntro")}
      />
      <div className="form-stack notification-panel">
        {!data && status.isPending && <Pending />}
        {status.error && (
          <ErrorState
            error={status.error}
            retry={() => {
              void status.refetch();
            }}
          />
        )}
        {data && (
          <section className="form-section">
            <h2>
              <span
                className="health-status"
                data-status={data.enabled ? "up" : "disabled"}
              >
                <span className="health-dot" aria-hidden="true" />
              </span>
              {t(data.enabled ? "notificationEnabled" : "notificationDisabled")}
            </h2>
            {!data.enabled && <p>{t("notificationConfigure")}</p>}
            <p>{t("notificationPrivacy")}</p>
            <p>{t("notificationDelivery")}</p>
            <p>
              {t("notificationThresholds", {
                failures: `\u{2068}${data.failureThreshold.toLocaleString(locale)}\u{2069}`,
                recoveries: `\u{2068}${data.recoveryThreshold.toLocaleString(locale)}\u{2069}`,
              })}
            </p>
            <p>{t("notificationThresholdHint")}</p>
            <div className="notification-config">
              <code className="break-all" dir="ltr">
                NEXA_NOTIFICATION_FAILURE_THRESHOLD
              </code>
              <code className="break-all" dir="ltr">
                NEXA_NOTIFICATION_RECOVERY_THRESHOLD
              </code>
            </div>
            {data.enabled && (
              <>
                <div>
                  <Button
                    id="test-notification"
                    onClick={() => setConfirming(true)}
                  >
                    {t("notificationTest")}
                  </Button>
                </div>
                <div className="notification-state" aria-live="polite">
                  <p>
                    {t("notificationPending", {
                      count: data.pending.toLocaleString(locale),
                    })}
                  </p>
                  <p>
                    {t("notificationDropped", {
                      count: data.dropped.toLocaleString(locale),
                    })}
                  </p>
                  {data.lastAttempt ? (
                    <p>
                      {t("notificationLast", {
                        time: new Date(data.lastAttempt).toLocaleString(locale),
                      })}
                      :{" "}
                      {t(
                        data.lastResult === "sent"
                          ? "notificationSent"
                          : "notificationFailed",
                      )}
                      {data.httpStatus !== null && (
                        <>
                          {" "}
                          (<bdi>HTTP {data.httpStatus}</bdi>)
                        </>
                      )}
                    </p>
                  ) : (
                    <p>{t("notificationNone")}</p>
                  )}
                </div>
              </>
            )}
          </section>
        )}
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t("notificationTest")}
        description={t("notificationConfirm")}
        action={t("notificationTest")}
        onConfirm={async () => {
          await api.testNotification();
          await status.refetch();
          toast.success(t("notificationQueued"));
        }}
      />
    </>
  );
}
