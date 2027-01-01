import { useState } from "react";
import { useI18n } from "@/app/preferences";
import { trend, lastOutage, type Span } from "@/lib/health-trend";
import { Button } from "@/components/ui/button";

export function HealthTrend({
  hours,
  events,
  now,
}: {
  hours: Parameters<typeof trend>[0];
  events: Parameters<typeof lastOutage>[0];
  now: number;
}) {
  const { t, locale } = useI18n();
  const [span, setSpan] = useState<Span>(1);
  const { total, points } = trend(hours, span, now);
  const recovery = lastOutage(events);
  const number = (n: number, unit: string) =>
    n.toLocaleString(locale, { style: "unit", unit, maximumFractionDigits: 2 });
  const stamp = (at: number) =>
    new Date(at).toLocaleString(locale, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  const percent = (n: number) =>
    n.toLocaleString(locale, { style: "percent", maximumFractionDigits: 2 });
  return (
    <section className="notice grid gap-3">
      <div className="flex flex-wrap gap-2">
        {([1, 7, 30] as const).map((n) => (
          <Button
            type="button"
            size="sm"
            key={n}
            variant={span === n ? "default" : "outline"}
            aria-pressed={n === span}
            onClick={() => setSpan(n)}
          >
            {n === 1 ? number(24, "hour") : number(n, "day")}
          </Button>
        ))}
      </div>
      {(["rate", "ms"] as const).map((key) => {
        const label = t(key === "rate" ? "probeRate" : "probeTime");
        const format = (v: typeof total) =>
          !v
            ? t("healthUnknown")
            : key === "rate"
              ? percent(v.rate)
              : number(v.ms, "millisecond");
        const limit =
          key === "rate"
            ? 1
            : Math.max(1, ...points.map((p) => p.value?.ms ?? 0));
        return (
          <figure key={key}>
            <figcaption className="flex justify-between gap-2">
              <span>{label}</span>
              <strong>{format(total)}</strong>
            </figcaption>
            <svg
              className="h-16 w-full text-primary"
              role="img"
              aria-label={label}
              viewBox={`0 0 ${points.length * 10} 50`}
              preserveAspectRatio="none"
            >
              {points.map(({ at, value }, i) => {
                const height = value
                  ? Math.max(2, (value[key] * 50) / limit)
                  : 1;
                return (
                  <rect
                    key={at}
                    x={10 * i}
                    y={50 - height}
                    rx="1"
                    width="8"
                    height={height}
                    fill="currentColor"
                    opacity={value ? 1 : 0.3}
                  >
                    <title>
                      {stamp(at)} · {format(value)}
                    </title>
                  </rect>
                );
              })}
            </svg>
          </figure>
        );
      })}
      <div
        className="flex justify-between text-xs text-muted-foreground"
        dir="ltr"
      >
        <span>{stamp(points[0]!.at)}</span>
        <span>{stamp(now)}</span>
      </div>
      <p>
        {t("lastRecovery")} ·{" "}
        {recovery ? (
          <>
            {stamp(recovery.at)} · {number(recovery.seconds, "second")}
          </>
        ) : (
          t("healthUnknown")
        )}
      </p>
      <details>
        <summary className="cursor-pointer">
          {t("probeRate")} / {t("probeTime")}
        </summary>
        <ol className="max-h-48 overflow-auto">
          {points.map(({ at, value }) => (
            <li key={at}>
              {stamp(at)} ·{" "}
              {value
                ? percent(value.rate) + " / " + number(value.ms, "millisecond")
                : t("healthUnknown")}
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
