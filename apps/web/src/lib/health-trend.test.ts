import { it, expect } from "vitest";
import { trend, lastOutage } from "./health-trend";
it("weights by probe count and keeps unobserved time unknown", () => {
  const samples = [
    { hour: 997, checks: 9, successes: 9, elapsedUs: 9000 },
    { hour: 999, checks: 1, successes: 0, elapsedUs: 11000 },
    { hour: 970, checks: 1, successes: 0, elapsedUs: 1000 },
  ];
  const now = 999 * 3600000;
  const day = trend(samples, 1, now);
  expect(day.total).toEqual({ rate: 0.9, ms: 2 });
  expect(day.points[22]?.value).toBeNull();
  expect(day.points[23]?.value?.rate).toBe(0);
  expect(trend(samples, 7, now).points[6]?.value).toEqual(day.total);
  expect(trend([], 30, now).points).toHaveLength(30);
  const up = {
    status: "up" as const,
    occurredAt: new Date(now).toISOString(),
    httpStatus: null,
    reason: null,
  };
  const down = {
    ...up,
    status: "down" as const,
    occurredAt: new Date(now - 30000).toISOString(),
  };
  expect(lastOutage([up, down])?.seconds).toBe(30);
  expect(lastOutage([up, { ...up, status: "unknown" }, down])).toBeNull();
});
