import type { components } from "./api/schema";

type Hour = NonNullable<
  components["schemas"]["HealthDiagnostic"]["hours"]
>[number];
export type Span = 1 | 7 | 30;
export function trend(hours: Hour[], span: Span, now: number) {
  const end = Math.floor(now / 3600000) + 1;
  const start = end - span * 24;
  const step = span === 1 ? 1 : 24;
  const buckets = Array.from({ length: (span * 24) / step }, (_, i) => ({
    hour: start + i * step,
    checks: 0,
    successes: 0,
    elapsedUs: 0,
  }));
  const total = { checks: 0, successes: 0, elapsedUs: 0 };
  for (const h of hours) {
    if (h.hour < start || h.hour >= end) continue;
    for (const b of [total, buckets[Math.floor((h.hour - start) / step)]!]) {
      b.checks += h.checks;
      b.successes += h.successes;
      b.elapsedUs += h.elapsedUs;
    }
  }
  const summary = (b: typeof total) =>
    b.checks
      ? { rate: b.successes / b.checks, ms: b.elapsedUs / b.checks / 1000 }
      : null;
  return {
    total: summary(total),
    points: buckets.map((b) => ({ at: b.hour * 3600000, value: summary(b) })),
  };
}

export function lastOutage(events: components["schemas"]["HealthEvent"][]) {
  for (let i = 0; i < events.length - 1; i++) {
    const up = events[i]!,
      down = events[i + 1]!;
    if (up.status === "unknown" || down.status === "unknown") break;
    if (up.status === "up" && down.status === "down") {
      const at = Date.parse(up.occurredAt);
      return {
        at,
        seconds: Math.max(
          0,
          Math.round((at - Date.parse(down.occurredAt)) / 1000),
        ),
      };
    }
  }
  return null;
}
