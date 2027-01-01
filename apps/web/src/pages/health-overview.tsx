import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useI18n } from "@/app/preferences";
import type { MessageKey } from "@/locales/en";
import { api, ApiError } from "@/lib/api/client";
import { ErrorState, PageHeading, Pending } from "@/components/common";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Overview = Awaited<ReturnType<typeof api.healthOverview>>;
type Status = Overview["services"][number]["status"];
const statusKeys: Record<Status, MessageKey> = {
  up: "healthUp",
  down: "healthDown",
  unknown: "healthUnknown",
  disabled: "healthDisabled",
};
const statuses = ["up", "down", "unknown", "disabled"] as const;
const reasonKeys = {
  http: "healthReasonHttp",
  timeout: "healthReasonTimeout",
  dns: "healthReasonDNS",
  tls: "healthReasonTLS",
  network: "healthReasonNetwork",
  started: "healthHistoryStarted",
  disabled: "healthDisabled",
} as const;

export function HealthOverviewPage() {
  const { t, locale } = useI18n();
  const [filter, setFilter] = useState<Status | "all">("all");
  const [page, setPage] = useState(1);
  const overview = useQuery({
    queryKey: ["admin", "health-overview"],
    queryFn: ({ signal }) => api.healthOverview(signal),
    refetchInterval: 15_000,
    retry: false,
  });
  const data = overview.data;
  const counts = { up: 0, down: 0, unknown: 0, disabled: 0 };
  for (const service of data?.services ?? []) counts[service.status]++;
  const changeStatus = (status: Status | "all") => {
    setFilter(status);
    setPage(1);
  };
  const rows =
    data?.services.filter(
      (service) => filter === "all" || service.status === filter,
    ) ?? [];
  const pages = Math.max(1, Math.ceil(rows.length / 50));
  const currentPage = Math.min(page, pages);
  const visible = rows.slice((currentPage - 1) * 50, currentPage * 50);
  return (
    <>
      <PageHeading
        title={t("healthOverview")}
        description={t("healthOverviewIntro")}
      />
      {overview.isPending && overview.fetchStatus !== "paused" && <Pending />}
      {(overview.isError || overview.fetchStatus === "paused") && (
        <ErrorState
          error={overview.error ?? new ApiError(0, "NETWORK_ERROR")}
          retry={() => void overview.refetch()}
        />
      )}
      {data && !overview.isError && overview.fetchStatus !== "paused" && (
        <div className="form-stack health-panels">
          <div
            className="health-counts"
            role="group"
            aria-label={t("healthFilter")}
          >
            {statuses.map((status) => (
              <button
                key={status}
                type="button"
                aria-pressed={filter === status}
                onClick={() => changeStatus(filter === status ? "all" : status)}
              >
                <span className="health-status" data-status={status}>
                  <span className="health-dot" aria-hidden="true" />
                  {t(statusKeys[status])}
                </span>{" "}
                <strong>{counts[status].toLocaleString(locale)}</strong>
              </button>
            ))}
          </div>
          <section
            className="form-section health-overview"
            aria-label={t("healthOverview")}
          >
            <div className="table-tools">
              <Select
                value={filter}
                onValueChange={(value) => changeStatus(value as Status | "all")}
              >
                <SelectTrigger aria-label={t("healthFilter")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("healthAllStatuses")}</SelectItem>
                  {(["down", "unknown", "up", "disabled"] as const).map(
                    (status) => (
                      <SelectItem key={status} value={status}>
                        {t(statusKeys[status])}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
              <p role="status" aria-live="polite">
                {t("totalServices", { count: rows.length })}
              </p>
            </div>
            {data.services.some(
              (service) => service.notificationState != null,
            ) && <p>{t("healthNotificationHint")}</p>}
            {visible.length === 0 ? (
              <p>{t("noResults")}</p>
            ) : (
              <ul className="grid gap-3">
                {visible.map((service) => (
                  <li
                    key={service.serviceId}
                    className="grid gap-1 border-b border-border pb-3 last:border-0"
                  >
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <Link
                        className="inline-flex min-h-11 min-w-11 items-center break-all font-medium underline underline-offset-4"
                        to={`/admin/services/${service.serviceId}`}
                      >
                        <bdi>{service.name}</bdi>
                      </Link>
                      {!service.isVisible && (
                        <span className="muted">{t("hidden")}</span>
                      )}
                      <span
                        className="health-status"
                        data-status={service.status}
                      >
                        <span className="health-dot" aria-hidden="true" />
                        {t(statusKeys[service.status])}
                      </span>
                    </div>
                    {service.notificationState != null && (
                      <p className="muted">
                        {t("healthNotificationState", {
                          state: t(statusKeys[service.notificationState]),
                        })}
                      </p>
                    )}
                    {service.checkedAt && (
                      <p className="muted">
                        {t("healthLastChecked", {
                          time: `\u{2068}${new Date(service.checkedAt).toLocaleString(locale)}\u{2069}`,
                        })}
                      </p>
                    )}
                    {service.reason && (
                      <p className="muted">{t(reasonKeys[service.reason])}</p>
                    )}
                    {service.httpStatus !== null && (
                      <code dir="ltr">HTTP {service.httpStatus}</code>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {pages > 1 && (
              <div className="pagination">
                <Button
                  variant="outline"
                  disabled={currentPage <= 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  {t("previous")}
                </Button>
                <span className="muted">
                  {t("page", {
                    page: currentPage.toLocaleString(locale),
                    total: pages.toLocaleString(locale),
                  })}
                </span>
                <Button
                  variant="outline"
                  disabled={currentPage >= pages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  {t("next")}
                </Button>
              </div>
            )}
          </section>
          <section
            className="form-section event-stream"
            aria-labelledby="health-overview-events"
          >
            <h2 id="health-overview-events">{t("healthHistory")}</h2>
            <p>{t("healthOverviewHistoryHint")}</p>
            {data.events.length === 0 ? (
              <p>{t("healthHistoryEmpty")}</p>
            ) : (
              <ol className="grid gap-3">
                {data.events.map((event, index) => (
                  <li
                    key={`${event.serviceId}-${event.occurredAt}-${index}`}
                    className="border-b border-border pb-3 last:border-0"
                  >
                    <Link
                      className="inline-flex min-h-11 min-w-11 items-center break-all font-medium underline underline-offset-4"
                      to={`/admin/services/${event.serviceId}`}
                    >
                      <bdi>{event.serviceName}</bdi>
                    </Link>
                    <p>
                      <time dateTime={event.occurredAt}>
                        <bdi>
                          {new Date(event.occurredAt).toLocaleString(locale)}
                        </bdi>
                      </time>
                      {" — "}
                      <strong>{t(statusKeys[event.status])}</strong>
                    </p>
                    {event.reason && (
                      <p className="muted">{t(reasonKeys[event.reason])}</p>
                    )}
                    {event.httpStatus !== null && (
                      <code dir="ltr">HTTP {event.httpStatus}</code>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </>
  );
}
