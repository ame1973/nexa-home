import { expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { routes } from "@/app/routes";
import { queryClient } from "@/lib/api/client";
import { renderRoutes } from "@/test/render";
import { csrf, fixtureId, stamp } from "@/test/fixtures";
import { apiURL, denied, server } from "@/test/server";

const entries = [
  {
    serviceId: fixtureId(100),
    name: "Private NAS",
    isVisible: false,
    status: "down",
    checkedAt: stamp,
    reason: "http",
    httpStatus: 503,
    notificationState: "up",
  },
  {
    serviceId: fixtureId(101),
    name: "Public service",
    isVisible: true,
    status: "up",
    checkedAt: stamp,
    reason: null,
    httpStatus: 204,
    notificationState: "up",
  },
  {
    serviceId: fixtureId(102),
    name: "No monitoring",
    isVisible: true,
    status: "disabled",
    checkedAt: null,
    reason: null,
    httpStatus: null,
    notificationState: null,
  },
] as const;
const events = [
  {
    serviceId: fixtureId(100),
    serviceName: "Private NAS",
    status: "down",
    reason: "http",
    httpStatus: 503,
    occurredAt: stamp,
  },
] as const;
function signedIn() {
  server.use(
    http.get(apiURL("/auth/me"), () =>
      HttpResponse.json({ username: "owner", csrfToken: csrf }),
    ),
  );
}

it("shows private diagnostics and recent events and filters statuses", async () => {
  signedIn();
  server.use(
    http.get(apiURL("/admin/health"), () =>
      HttpResponse.json({ services: entries, events }),
    ),
  );
  const { user } = renderRoutes(routes, "/admin/health");
  await screen.findByRole("heading", { name: "Health overview" });
  const services = await screen.findByRole("region", {
    name: "Health overview",
  });
  expect(await within(services).findByText("Private NAS")).toBeVisible();
  expect(services).toHaveTextContent("Hidden");
  expect(services).toHaveTextContent("Unavailable");
  expect(services).toHaveTextContent("HTTP 503");
  expect(services).toHaveTextContent("Confirmed notification state: Available");
  expect(services).toHaveTextContent(
    "not confirmation that a notification was delivered",
  );
  const history = screen.getByRole("region", { name: "Recent health events" });
  expect(within(history).getByText("Private NAS")).toBeVisible();
  expect(history).toHaveTextContent("not measured uptime");
  const available = screen.getByRole("button", { name: "Available 1" });
  await user.click(available);
  expect(available).toHaveAttribute("aria-pressed", "true");
  expect(within(services).queryByText("Private NAS")).toBeNull();
  expect(within(services).getByText("Public service")).toBeVisible();
  await user.click(available);
  expect(available).toHaveAttribute("aria-pressed", "false");
  expect(within(services).getByText("Private NAS")).toBeVisible();
  await user.click(screen.getByRole("combobox", { name: "Filter by status" }));
  await user.click(await screen.findByRole("option", { name: "Unavailable" }));
  expect(within(services).getByText("Private NAS")).toBeVisible();
  expect(
    within(services).queryByText("Public service"),
  ).not.toBeInTheDocument();
  expect(within(history).getByText("Private NAS")).toBeVisible();
});

it("hides stale health data on error and can retry", async () => {
  signedIn();
  let failed = false;
  server.use(
    http.get(apiURL("/admin/health"), () =>
      failed
        ? denied(500, "INTERNAL_ERROR")
        : HttpResponse.json({ services: entries, events }),
    ),
  );
  const { user } = renderRoutes(routes, "/admin/health");
  expect(await screen.findAllByText("Private NAS")).toHaveLength(2);
  failed = true;
  await queryClient.invalidateQueries({
    queryKey: ["admin", "health-overview"],
  });
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.queryByText("Private NAS")).not.toBeInTheDocument();
  failed = false;
  await user.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findAllByText("Private NAS")).toHaveLength(2);
});

it("paginates large overviews without losing services", async () => {
  signedIn();
  const services = Array.from({ length: 51 }, (_, index) => ({
    ...entries[1],
    serviceId: fixtureId(1000 + index),
    name: `Service ${index + 1}`,
  }));
  server.use(
    http.get(apiURL("/admin/health"), () =>
      HttpResponse.json({ services, events: [] }),
    ),
  );
  const { user } = renderRoutes(routes, "/admin/health");
  expect(await screen.findByText("51 services")).toBeVisible();
  expect(screen.queryByText("Service 51")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => expect(screen.getByText("Service 51")).toBeVisible());
  expect(screen.getByText("Page 2 of 2")).toBeVisible();
});
