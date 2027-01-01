import { expect, it } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { Outlet } from "react-router-dom";
import { PreferencesProvider } from "@/app/preferences";
import { DuplicateServicePage, ServiceEditorPage } from "./service-editor";
import { ServicesPage } from "./services";
import { renderRoutes } from "@/test/render";
import { apiURL, denied, server } from "@/test/server";
import {
  fixtureId,
  fixtureServices,
  savedService,
  stamp,
} from "@/test/fixtures";
import { queryClient, type ServiceInput } from "@/lib/api/client";

const routes = [
  {
    element: (
      <PreferencesProvider>
        <Outlet />
      </PreferencesProvider>
    ),
    children: [
      { path: "/admin/services/new", element: <ServiceEditorPage /> },
      { path: "/admin/services/:id", element: <ServiceEditorPage /> },
      {
        path: "/admin/services/:id/duplicate",
        element: <DuplicateServicePage />,
      },
      { path: "/admin", element: <ServicesPage /> },
    ],
  },
];
it("creates a complete typed service from valid fields and a live non-navigating preview", async () => {
  let saved: ServiceInput | undefined;
  server.use(
    http.post(apiURL("/admin/services"), async ({ request }) => {
      saved = (await request.json()) as ServiceInput;
      return HttpResponse.json(savedService(saved), { status: 201 });
    }),
  );
  const { user, router } = renderRoutes(routes, "/admin/services/new");
  const name = await screen.findByRole("textbox", { name: "Name" });
  expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  await user.type(name, "My NAS");
  await user.type(
    screen.getByLabelText("Primary URL"),
    "https://nas.example.test",
  );
  expect(screen.getByRole("heading", { name: "My NAS" })).toBeVisible();
  expect(
    screen.queryByRole("link", { name: /My NAS/ }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/admin"));
  expect(saved).toMatchObject({
    name: "My NAS",
    links: [{ label: "primary", url: "https://nas.example.test" }],
    iconKind: "lucide",
    isVisible: true,
    openMode: "new_tab",
  });
  expect(saved).not.toHaveProperty("id");
});
it("applies a common-service preset and leaves the service URL for the administrator", async () => {
  let saved: ServiceInput | undefined;
  server.use(
    http.post(apiURL("/admin/services"), async ({ request }) => {
      saved = (await request.json()) as ServiceInput;
      return HttpResponse.json(savedService(saved), { status: 201 });
    }),
  );
  const { user, router } = renderRoutes(routes, "/admin/services/new");
  await user.click(
    await screen.findByRole("button", { name: "Browse self-hosted apps" }),
  );
  const dialog = screen.getByRole("dialog");
  await user.type(
    within(dialog).getByRole("searchbox", { name: "Search" }),
    "jelly",
  );
  await user.click(
    await within(dialog).findByRole("button", { name: /^Jellyfin/ }),
  );

  expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Jellyfin");
  expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue(
    "Organize and stream your own movies, shows and music without a cloud account or paid features.",
  );
  expect(screen.getByLabelText("Primary URL")).toHaveValue("");
  await user.type(
    screen.getByLabelText("Primary URL"),
    "https://media.example.test",
  );
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/admin"));
  expect(saved).toMatchObject({
    name: "Jellyfin",
    description:
      "Organize and stream your own movies, shows and music without a cloud account or paid features.",
    iconKind: "lucide",
    iconValue: "catalog-jellyfin",
    links: [{ label: "primary", url: "https://media.example.test" }],
  });
});

it("searches service-specific descriptions and category labels without crashing", async () => {
  const { user } = renderRoutes(routes, "/admin/services/new");
  await user.click(
    await screen.findByRole("button", { name: "Browse self-hosted apps" }),
  );
  const dialog = screen.getByRole("dialog");
  const search = within(dialog).getByRole("searchbox", { name: "Search" });
  fireEvent.change(search, {
    target: { value: "privacy-conscious traffic insights" },
  });
  expect(within(dialog).getByRole("button", { name: /Ackee/ })).toBeVisible();
  fireEvent.change(search, { target: { value: "NAS storage administration" } });
  expect(
    within(dialog).getByRole("button", { name: /AirDC\+\+ Web Client/ }),
  ).toBeVisible();
});

it("enables a health check only with a valid endpoint and interval", async () => {
  let saved: ServiceInput | undefined;
  server.use(
    http.post(apiURL("/admin/services"), async ({ request }) => {
      saved = (await request.json()) as ServiceInput;
      return HttpResponse.json(savedService(saved), { status: 201 });
    }),
  );
  const { user, router } = renderRoutes(routes, "/admin/services/new");
  await user.type(
    await screen.findByRole("textbox", { name: "Name" }),
    "Monitored NAS",
  );
  await user.type(
    screen.getByLabelText("Primary URL"),
    "https://nas.example.test",
  );
  await user.click(
    screen.getByRole("switch", { name: "Monitor this service" }),
  );
  const address = screen.getByLabelText("Health check URL");
  const interval = screen.getByLabelText("Check interval (seconds)");
  expect(interval).toHaveValue(60);
  fireEvent.change(address, {
    target: { value: "https://nas.example.test/health#fragment" },
  });
  fireEvent.blur(address);
  expect(address).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  fireEvent.change(address, {
    target: { value: "https://nas.example.test/health" },
  });
  fireEvent.change(interval, { target: { value: "29" } });
  fireEvent.blur(interval);
  expect(interval).toHaveAttribute("aria-invalid", "true");
  fireEvent.change(interval, { target: { value: "86401" } });
  expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  fireEvent.change(interval, { target: { value: "30" } });
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/admin"));
  expect(saved?.healthCheck).toEqual({
    url: "https://nas.example.test/health",
    intervalSeconds: 30,
  });
});

it("tests an unsaved health configuration without requiring the rest of the service", async () => {
  let checked: unknown;
  let saves = 0;
  server.use(
    http.post(apiURL("/admin/health/test"), async ({ request }) => {
      checked = await request.json();
      return HttpResponse.json({ status: "up", reason: null, httpStatus: 204 });
    }),
    http.post(apiURL("/admin/services"), () => {
      saves++;
      return denied(500, "INTERNAL_ERROR");
    }),
  );
  const { user, router } = renderRoutes(routes, "/admin/services/new");
  await user.click(
    await screen.findByRole("switch", { name: "Monitor this service" }),
  );
  const button = screen.getByRole("button", { name: "Test health check" });
  expect(button).toBeDisabled();
  const address = screen.getByLabelText("Health check URL");
  const interval = screen.getByLabelText("Check interval (seconds)");
  fireEvent.change(address, {
    target: { value: "https://nas.example.test/check" },
  });
  expect(button).toBeEnabled();
  expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  await user.click(button);
  expect(await screen.findByText("Test result: Available")).toBeVisible();
  expect(screen.getByText("HTTP 204")).toBeVisible();
  expect(checked).toEqual({
    url: "https://nas.example.test/check",
    intervalSeconds: 60,
  });
  expect(saves).toBe(0);
  expect(router.state.location.pathname).toBe("/admin/services/new");

  fireEvent.change(interval, { target: { value: "29" } });
  expect(screen.queryByText("Test result: Available")).not.toBeInTheDocument();
  expect(button).toBeDisabled();
  fireEvent.change(interval, { target: { value: "60" } });
  fireEvent.change(address, {
    target: { value: "https://nas.example.test/check#fragment" },
  });
  expect(button).toBeDisabled();
});

it("cancels a stale health test when the draft changes and shows the latest failure", async () => {
  let calls = 0;
  let aborted = false;
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.post(apiURL("/admin/health/test"), async ({ request }) => {
      calls++;
      if (calls === 1) {
        request.signal.addEventListener("abort", () => {
          aborted = true;
        });
        await pending;
        return HttpResponse.json({
          status: "up",
          reason: null,
          httpStatus: 204,
        });
      }
      return HttpResponse.json({
        status: "down",
        reason: "http",
        httpStatus: 503,
      });
    }),
  );
  const { user } = renderRoutes(routes, "/admin/services/new");
  await user.click(
    await screen.findByRole("switch", { name: "Monitor this service" }),
  );
  const address = screen.getByLabelText("Health check URL");
  const button = screen.getByRole("button", { name: "Test health check" });
  fireEvent.change(address, {
    target: { value: "https://old.example.test/check" },
  });
  await user.click(button);
  expect(await screen.findByText("Testing health check…")).toBeVisible();
  expect(button).toBeDisabled();
  try {
    fireEvent.change(address, {
      target: { value: "https://new.example.test/check" },
    });
    await waitFor(() => expect(aborted).toBe(true));
    expect(screen.queryByText("Testing health check…")).not.toBeInTheDocument();
    await user.click(button);
    expect(await screen.findByText("Test result: Unavailable")).toBeVisible();
    expect(screen.getByText("Unexpected HTTP response")).toBeVisible();
    expect(screen.getByText("HTTP 503")).toBeVisible();
    release();
    await waitFor(() =>
      expect(screen.getByText("Test result: Unavailable")).toBeVisible(),
    );
    expect(
      screen.queryByText("Test result: Available"),
    ).not.toBeInTheDocument();
  } finally {
    release();
  }
});

it.each([
  ["timeout", "Request timed out"],
  ["dns", "DNS lookup failed"],
  ["tls", "TLS certificate verification failed"],
  ["network", "Network request failed"],
] as const)(
  "shows a sanitized %s health-test failure",
  async (reason, message) => {
    server.use(
      http.post(apiURL("/admin/health/test"), () =>
        HttpResponse.json({ status: "down", reason, httpStatus: null }),
      ),
    );
    const { user } = renderRoutes(routes, "/admin/services/new");
    await user.click(
      await screen.findByRole("switch", { name: "Monitor this service" }),
    );
    fireEvent.change(screen.getByLabelText("Health check URL"), {
      target: { value: "https://nas.example.test/check" },
    });
    await user.click(screen.getByRole("button", { name: "Test health check" }));
    expect(await screen.findByText("Test result: Unavailable")).toBeVisible();
    expect(screen.getByText(message)).toBeVisible();
    expect(screen.queryByText(/^HTTP \d/)).not.toBeInTheDocument();
  },
);

it("tests changed health settings without saving or replacing the saved diagnostic", async () => {
  const current = {
    ...fixtureServices(1)[0]!,
    healthCheck: {
      url: "https://saved.example.test/check",
      intervalSeconds: 60,
    },
  };
  let checked: unknown;
  let saves = 0;
  server.use(
    http.get(apiURL(`/admin/services/${current.id}`), () =>
      HttpResponse.json(current),
    ),
    http.post(apiURL("/admin/health/test"), async ({ request }) => {
      checked = await request.json();
      return HttpResponse.json({ status: "up", reason: null, httpStatus: 200 });
    }),
    http.put(apiURL(`/admin/services/${current.id}`), () => {
      saves++;
      return denied(500, "INTERNAL_ERROR");
    }),
  );
  const { user } = renderRoutes(routes, `/admin/services/${current.id}`);
  expect(await screen.findByText("Saved health check status")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Health check URL"), {
    target: { value: "https://draft.example.test/check" },
  });
  await user.click(screen.getByRole("button", { name: "Test health check" }));
  expect(await screen.findByText("Test result: Available")).toBeVisible();
  expect(
    screen.getByText(
      "This status reflects saved settings, not unsaved changes.",
    ),
  ).toBeVisible();
  expect(checked).toEqual({
    url: "https://draft.example.test/check",
    intervalSeconds: 60,
  });
  expect(saves).toBe(0);
});

it("shows a request error for a rate-limited health test", async () => {
  server.use(
    http.post(apiURL("/admin/health/test"), () => denied(429, "RATE_LIMITED")),
  );
  const { user } = renderRoutes(routes, "/admin/services/new");
  await user.click(
    await screen.findByRole("switch", { name: "Monitor this service" }),
  );
  fireEvent.change(screen.getByLabelText("Health check URL"), {
    target: { value: "https://nas.example.test/check" },
  });
  await user.click(screen.getByRole("button", { name: "Test health check" }));
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.queryByText("Test result: Available")).not.toBeInTheDocument();
});

it("shows the saved health diagnostic for a hidden service without exposing raw errors", async () => {
  const current = {
    ...fixtureServices(1)[0]!,
    isVisible: false,
    healthCheck: {
      url: "https://nas.example.test/private-check",
      intervalSeconds: 60,
    },
  };
  server.use(
    http.get(apiURL(`/admin/services/${current.id}`), () =>
      HttpResponse.json(current),
    ),
    http.get(apiURL(`/admin/services/${current.id}/health`), () =>
      HttpResponse.json({
        serviceId: current.id,
        status: "down",
        checkedAt: "2026-12-01T10:00:00Z",
        reason: "http",
        httpStatus: 503,
        notificationState: "up",
      }),
    ),
  );
  const { user } = renderRoutes(routes, `/admin/services/${current.id}`);
  expect(await screen.findByText("Saved health check status")).toBeVisible();
  expect(await screen.findByText("Unavailable")).toBeVisible();
  expect(screen.getByText("Unexpected HTTP response")).toBeVisible();
  expect(screen.getByText("HTTP 503")).toBeVisible();
  expect(
    screen.getByText("Confirmed notification state: Available"),
  ).toBeVisible();
  expect(
    screen.getByText(
      "This is not confirmation that a notification was delivered.",
    ),
  ).toBeVisible();
  expect(screen.getByText(/Last checked:/)).toBeVisible();
  await user.clear(screen.getByLabelText("Health check URL"));
  await user.type(
    screen.getByLabelText("Health check URL"),
    "https://nas.example.test/new",
  );
  expect(
    screen.getByText(
      "This status reflects saved settings, not unsaved changes.",
    ),
  ).toBeVisible();
  expect(screen.getByText("HTTP 503")).toBeVisible();
});

it("shows recent sanitized history for a hidden service and retries a failed load", async () => {
  const current = { ...fixtureServices(1)[0]!, isVisible: false };
  let fail = true;
  server.use(
    http.get(apiURL(`/admin/services/${current.id}`), () =>
      HttpResponse.json(current),
    ),
    http.get(apiURL(`/admin/services/${current.id}/health/history`), () =>
      fail
        ? denied(500, "INTERNAL_ERROR")
        : HttpResponse.json([
            {
              status: "down",
              reason: "http",
              httpStatus: 503,
              occurredAt: stamp,
            },
            {
              status: "unknown",
              reason: "started",
              httpStatus: null,
              occurredAt: stamp,
            },
          ]),
    ),
  );
  const { user } = renderRoutes(routes, `/admin/services/${current.id}`);
  await user.click(await screen.findByText("Recent health events"));
  expect(await screen.findByRole("alert")).toBeVisible();
  fail = false;
  await user.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("Unexpected HTTP response")).toBeVisible();
  expect(screen.getByText("HTTP 503")).toBeVisible();
  expect(screen.getByText("Monitoring started or restarted")).toBeVisible();
  expect(screen.getByText(/not an uptime calculation/)).toBeVisible();
});

it.each([
  ["timeout", "Request timed out"],
  ["dns", "DNS lookup failed"],
  ["tls", "TLS certificate verification failed"],
  ["network", "Network request failed"],
] as const)("shows the sanitized %s diagnosis", async (reason, message) => {
  const current = {
    ...fixtureServices(1)[0]!,
    healthCheck: {
      url: "https://nas.example.test/health",
      intervalSeconds: 60,
    },
  };
  server.use(
    http.get(apiURL(`/admin/services/${current.id}`), () =>
      HttpResponse.json(current),
    ),
    http.get(apiURL(`/admin/services/${current.id}/health`), () =>
      HttpResponse.json({
        serviceId: current.id,
        status: "down",
        checkedAt: stamp,
        reason,
        httpStatus: null,
      }),
    ),
  );
  renderRoutes(routes, `/admin/services/${current.id}`);
  expect(await screen.findByText(message)).toBeVisible();
  expect(screen.queryByText(/^HTTP \d/)).not.toBeInTheDocument();
});

it("hides stale diagnostics after a failed refresh and allows retry", async () => {
  const current = {
    ...fixtureServices(1)[0]!,
    healthCheck: {
      url: "https://nas.example.test/health",
      intervalSeconds: 60,
    },
  };
  let fail = false;
  server.use(
    http.get(apiURL(`/admin/services/${current.id}`), () =>
      HttpResponse.json(current),
    ),
    http.get(apiURL(`/admin/services/${current.id}/health`), () =>
      fail
        ? denied(500, "INTERNAL_ERROR")
        : HttpResponse.json({
            serviceId: current.id,
            status: "down",
            checkedAt: stamp,
            reason: "http",
            httpStatus: 503,
          }),
    ),
  );
  const { user } = renderRoutes(routes, `/admin/services/${current.id}`);
  expect(await screen.findByText("HTTP 503")).toBeVisible();
  fail = true;
  await queryClient.invalidateQueries({
    queryKey: ["admin", "service-health", current.id],
  });
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.queryByText("HTTP 503")).not.toBeInTheDocument();
  fail = false;
  await user.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("HTTP 503")).toBeVisible();
});

it("explicitly disables an existing health check without changing its service links", async () => {
  const current = {
    ...fixtureServices(1)[0]!,
    healthCheck: {
      url: "https://nas.example.test/health",
      intervalSeconds: 120,
    },
  };
  let saved: ServiceInput | undefined;
  server.use(
    http.get(apiURL(`/admin/services/${current.id}`), () =>
      HttpResponse.json(current),
    ),
    http.put(apiURL(`/admin/services/${current.id}`), async ({ request }) => {
      saved = (await request.json()) as ServiceInput;
      return HttpResponse.json(savedService(saved, current.id));
    }),
  );
  const { user, router } = renderRoutes(
    routes,
    `/admin/services/${current.id}`,
  );
  const toggle = await screen.findByRole("switch", {
    name: "Monitor this service",
  });
  expect(toggle).toBeChecked();
  expect(screen.getByLabelText("Check interval (seconds)")).toHaveValue(120);
  await user.click(toggle);
  expect(screen.queryByLabelText("Health check URL")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/admin"));
  expect(saved?.healthCheck).toBeNull();
  expect(saved?.links[0]?.url).toBe(current.links[0]?.url);
});

it("validates on blur, focuses the first invalid field on submit and blocks unsafe URLs", async () => {
  renderRoutes(routes, "/admin/services/new");
  const name = await screen.findByRole("textbox", { name: "Name" });
  fireEvent.blur(name);
  expect(
    await screen.findByText("Enter a name within the character limit."),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText("Primary URL"), {
    target: { value: "javascript:alert(1)" },
  });
  fireEvent.blur(screen.getByLabelText("Primary URL"));
  expect(screen.getByLabelText("Primary URL")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  fireEvent.submit(name.closest("form")!);
  await waitFor(() => expect(name).toHaveFocus());
});
it("keeps edits on server failure and background refresh, with an explicit unsaved-navigation choice", async () => {
  let current = fixtureServices(1)[0]!;
  server.use(
    http.get(apiURL(`/admin/services/${current.id}`), () =>
      HttpResponse.json(current),
    ),
    http.put(apiURL(`/admin/services/${current.id}`), () =>
      denied(500, "INTERNAL_ERROR"),
    ),
  );
  const { user, router } = renderRoutes(
    routes,
    `/admin/services/${current.id}`,
  );
  const name = await screen.findByRole("textbox", { name: "Name" });
  await user.clear(name);
  await user.type(name, "Keep my edits");
  current = { ...current, name: "Changed elsewhere" };
  await queryClient.invalidateQueries({
    queryKey: ["admin", "service", current.id],
  });
  expect(name).toHaveValue("Keep my edits");
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The server could not complete this request.",
  );
  expect(name).toHaveValue("Keep my edits");
  await user.click(screen.getByRole("link", { name: "Cancel" }));
  const dialog = await screen.findByRole("alertdialog");
  await user.click(
    within(dialog).getByRole("button", { name: "Keep editing" }),
  );
  expect(router.state.location.pathname).toBe(`/admin/services/${current.id}`);
  await user.click(screen.getByRole("link", { name: "Cancel" }));
  await user.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", {
      name: "Discard changes",
    }),
  );
  await waitFor(() => expect(router.state.location.pathname).toBe("/admin"));
});
it("sends whole category scopes including hidden services for keyboard reorder", async () => {
  const services = fixtureServices(4);
  services[3]!.isVisible = false;
  server.use(
    http.get(apiURL(`/admin/services/${services[1]!.id}`), () => HttpResponse.json(services[1]!)),
    http.get(apiURL("/admin/services/reorder"), () => HttpResponse.json([services[1]!.id,services[3]!.id])),
    http.get(apiURL("/admin/services"), () =>
      HttpResponse.json({
        items: services,
        total: services.length,
        page: 1,
        pageSize: 200,
      }),
    ),
  );
  let payload: unknown;
  server.use(
    http.put(apiURL("/admin/services/reorder"), async ({ request }) => {
      payload = await request.json();
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { user } = renderRoutes(routes, "/admin?view=services");
  await user.click(
    await screen.findByRole("button", { name: "Move down: Jellyfin" }),
  );
  await waitFor(() =>
    expect(payload).toEqual({
      categoryId: fixtureId(2),
      ids: [services[3]!.id, services[1]!.id],
    }),
  );
  expect(payload).toBeDefined();
});
it("disables reorder when search filters hide part of a scope and supports no-result recovery", async () => {
  const { user } = renderRoutes(routes, "/admin?view=services");
  await user.type(await screen.findByRole("searchbox"), "Jellyfin");
  expect(
    await screen.findByRole("button", { name: "Move down: Jellyfin" }),
  ).toBeDisabled();
  await user.clear(screen.getByRole("searchbox"));
  await user.type(screen.getByRole("searchbox"), "not in this catalog");
  expect(await screen.findByText("No matching services")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Clear" }));
  expect(
    await screen.findByRole("link", { name: "Synology Photos" }),
  ).toBeVisible();
});
it("retains the delete confirmation on failure, then removes the service after retry", async () => {
  const services = fixtureServices(1);
  let fail = true;
  let deleted = false;
  server.use(
    http.get(apiURL("/admin/services"), () =>
      HttpResponse.json({
        items: deleted ? [] : services,
        total: deleted ? 0 : 1,
        page: 1,
        pageSize: 200,
      }),
    ),
    http.delete(apiURL(`/admin/services/${services[0]!.id}`), () => {
      if (fail) return denied(500, "INTERNAL_ERROR");
      deleted = true;
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { user } = renderRoutes(routes, "/admin");
  await user.click(
    await screen.findByRole("button", { name: "Actions: Synology Photos" }),
  );
  await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog");
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  expect(await within(dialog).findByRole("alert")).toBeVisible();
  expect(deleted).toBe(false);
  fail = false;
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  expect(
    await screen.findByText("A place for everything you use."),
  ).toBeVisible();
  await waitFor(() =>
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
  );
});
it("reads a fresh full service before changing only a flag", async () => {
  const current = {
    ...fixtureServices(1)[0]!,
    description: "Fresh server description",
  };
  let saved: ServiceInput | undefined;
  server.use(
    http.get(apiURL(`/admin/services/${current.id}`), () =>
      HttpResponse.json(current),
    ),
    http.put(apiURL(`/admin/services/${current.id}`), async ({ request }) => {
      saved = (await request.json()) as ServiceInput;
      return HttpResponse.json(savedService(saved, current.id));
    }),
  );
  const { user } = renderRoutes(routes, "/admin");
  await user.click(
    await screen.findByRole("button", { name: "Favorite: Synology Photos" }),
  );
  await waitFor(() =>
    expect(saved).toMatchObject({
      isFavorite: false,
      description: "Fresh server description",
    }),
  );
  expect(saved?.links[0]).not.toHaveProperty("id");
});
it("paginates the complete catalog and resets the page when changing sort", async () => {
  const services = fixtureServices(51);
  server.use(
    http.get(apiURL("/admin/services"), ({request}) => {
      const params = new URL(request.url).searchParams;
      const page = Number(params.get("page"));
      expect(params.get("pageSize")).toBe("50");
      if (params.get("sort")==="desc") services.sort((a,b)=>b.name.localeCompare(a.name));
      return HttpResponse.json({
        items: services.slice(50*(page-1),50*page),
        total: services.length,
        page,
        pageSize: 50,
      });
    }),
  );
  const { user } = renderRoutes(routes, "/admin");
  const table = await screen.findByRole("table", { name: "Services" });
  expect(within(table).getAllByRole("row")).toHaveLength(51);
  await user.click(screen.getByRole("button", { name: "Next" }));
  expect(await screen.findByText("Page 2 of 2")).toBeVisible();
  expect(within(table).getAllByRole("row")).toHaveLength(2);
  await user.click(screen.getByRole("combobox", { name: "Sort" }));
  await user.click(screen.getByRole("option", { name: "Name Z–A" }));
  expect(await screen.findByText("Page 1 of 2")).toBeVisible();
  expect(within(table).getAllByRole("link")[0]).toHaveTextContent(
    "Synology Photos",
  );
});
it("confirms atomic batch changes and preserves the selection on conflict", async () => {
  const services = fixtureServices(2);
  let fail = true;
  let payload: unknown;
  server.use(
    http.get(apiURL("/admin/services"), () =>
      HttpResponse.json({
        items: services,
        total: services.length,
        page: 1,
        pageSize: 200,
      }),
    ),
    http.post(apiURL("/admin/services/batch"), async ({ request }) => {
      payload = await request.json();
      return fail
        ? denied(409, "CONFLICT")
        : new HttpResponse(null, { status: 204 });
    }),
  );
  const { user } = renderRoutes(routes, "/admin?view=services");
  await user.click(
    await screen.findByRole("checkbox", { name: "Select Synology Photos" }),
  );
  await user.click(screen.getByRole("checkbox", { name: "Select Jellyfin" }));
  expect(screen.getByText("2 selected")).toBeVisible();
  await user.click(screen.getByRole("combobox", { name: "Target" }));
  await user.click(await screen.findByRole("option", { name: "Workspace" }));
  await user.click(screen.getByRole("button", { name: "Apply to selected" }));
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog).toHaveTextContent("2 services");
  expect(dialog).toHaveTextContent("public homepage");
  expect(dialog).toHaveTextContent("Workspace");
  await user.click(
    within(dialog).getByRole("button", { name: "Apply to selected" }),
  );
  expect(await within(dialog).findByRole("alert")).toBeVisible();
  expect(screen.getByText("2 selected")).toBeVisible();
  expect(payload).toEqual({
    items: services.map(({ id, updatedAt }) => ({ id, updatedAt })),
    action: "category",
    targetId: fixtureId(2),
  });
  fail = false;
  await user.click(
    within(dialog).getByRole("button", { name: "Apply to selected" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
  );
  expect(screen.queryByText("2 selected")).not.toBeInTheDocument();
});

it("keeps batch selection across pages and supports selecting the current page", async () => {
  const services = fixtureServices(51);
  server.use(
    http.get(apiURL("/admin/services"), ({request}) => {
      const params = new URL(request.url).searchParams;
      const page = Number(params.get("page"));
      expect(params.get("pageSize")).toBe("50");
      if (params.get("sort")==="desc") services.sort((a,b)=>b.name.localeCompare(a.name));
      return HttpResponse.json({
        items: services.slice(50*(page-1),50*page),
        total: services.length,
        page,
        pageSize: 50,
      });
    }),
  );
  const { user } = renderRoutes(routes, "/admin");
  await user.click(
    await screen.findByRole("checkbox", { name: "Select this page" }),
  );
  expect(screen.getByText("50 selected")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Next" }));
  expect(await screen.findByText("Page 2 of 2")).toBeVisible();
  await user.click(screen.getByRole("checkbox", { name: "Select this page" }));
  expect(screen.getByText("51 selected")).toBeVisible();
  await user.click(screen.getByRole("checkbox", { name: "Select this page" }));
  expect(screen.getByText("50 selected")).toBeVisible();
});

it("supports cross-category dragging into empty groups and retries both partial scopes", async () => {
  let current = fixtureServices(1)[0]!;
  let fail = true;
  let puts = 0;
  const scopes: unknown[] = [];
  server.use(
    http.get(apiURL(`/admin/services/${current.id}`), () => HttpResponse.json(current)),
    http.get(apiURL("/admin/services/reorder"), ({request}) =>
      HttpResponse.json(new URL(request.url).searchParams.get("category") === current.categoryId ? [current.id] : []),
    ),
    http.get(apiURL("/admin/services"), () =>
      HttpResponse.json({ items: [current], total: 1, page: 1, pageSize: 200 }),
    ),
    http.put(apiURL(`/admin/services/${current.id}`), async ({ request }) => {
      puts++;
      const body = (await request.json()) as ServiceInput;
      current = { ...current, ...body, links: current.links };
      return HttpResponse.json(current);
    }),
    http.put(apiURL("/admin/services/reorder"), async ({ request }) => {
      scopes.push(await request.json());
      return fail
        ? denied(409, "CONFLICT")
        : new HttpResponse(null, { status: 204 });
    }),
  );
  const { user } = renderRoutes(routes, "/admin");
  const handle = await screen.findByRole("button", {
    name: "Drag to reorder: Synology Photos",
  });
  const dataTransfer = { setData() {}, effectAllowed: "", dropEffect: "" };
  fireEvent.dragStart(handle, { dataTransfer });
  const target = screen.getByText("Move to category: Workspace");
  fireEvent.dragOver(target, { dataTransfer });
  fireEvent.drop(target, { dataTransfer });
  const retry = await screen.findByRole("button", { name: "Retry ordering" });
  fail = false;
  await user.click(retry);
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Retry ordering" }),
    ).not.toBeInTheDocument(),
  );
  expect(puts).toBe(1);
  expect(scopes).toHaveLength(4);
  expect(scopes.slice(2)).toEqual([
    { categoryId: fixtureId(1), ids: [] },
    { categoryId: fixtureId(2), ids: [current.id] },
  ]);
});
it("finishes both scopes after a partial cross-category edit without resubmitting the service", async () => {
  let current = fixtureServices(1)[0]!;
  let puts = 0;
  let fail = true;
  const scopes: unknown[] = [];
  server.use(
    http.get(apiURL(`/admin/services/${current.id}`), () =>
      HttpResponse.json(current),
    ),
    http.get(apiURL("/admin/services/reorder"), ({request}) =>
      HttpResponse.json(new URL(request.url).searchParams.get("category") === current.categoryId ? [current.id] : []),
    ),
    http.get(apiURL("/admin/services"), () =>
      HttpResponse.json({ items: [current], total: 1, page: 1, pageSize: 200 }),
    ),
    http.put(apiURL(`/admin/services/${current.id}`), async ({ request }) => {
      puts++;
      const body = (await request.json()) as ServiceInput;
      current = {
        ...current,
        ...body,
        links: body.links.map((link, index) => ({
          ...link,
          id: fixtureId(20000 + index),
        })),
      };
      return HttpResponse.json(current);
    }),
    http.put(apiURL("/admin/services/reorder"), async ({ request }) => {
      scopes.push(await request.json());
      return fail
        ? denied(409, "CONFLICT")
        : new HttpResponse(null, { status: 204 });
    }),
  );
  const { user, router } = renderRoutes(
    routes,
    `/admin/services/${current.id}`,
  );
  await user.click(await screen.findByRole("combobox", { name: "Category" }));
  await user.click(await screen.findByRole("option", { name: "Workspace" }));
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  const retry = await screen.findByRole("button", { name: "Retry ordering" });
  expect(screen.getByRole("textbox", { name: "Name" })).toBeDisabled();
  fail = false;
  await user.click(retry);
  await waitFor(() => expect(router.state.location.pathname).toBe("/admin"));
  expect(puts).toBe(1);
  expect(scopes).toEqual([
    { categoryId: fixtureId(1), ids: [] },
    { categoryId: fixtureId(2), ids: [current.id] },
    { categoryId: fixtureId(1), ids: [] },
    { categoryId: fixtureId(2), ids: [current.id] },
  ]);
});

it("duplicates an existing service as a hidden, unmonitored draft and creates a new record", async () => {
  const current = {
    ...fixtureServices(1)[0]!,
    healthCheck: {
      url: "https://nas.example.test/health",
      intervalSeconds: 60,
    },
    links: [
      ...fixtureServices(1)[0]!.links,
      {
        id: fixtureId(900),
        label: "lan" as const,
        url: "http://nas.example.test",
      },
    ],
  };
  let saved: ServiceInput | undefined;
  let updates = 0;
  server.use(
    http.get(apiURL(`/admin/services/${current.id}`), () =>
      HttpResponse.json(current),
    ),
    http.post(apiURL("/admin/services"), async ({ request }) => {
      saved = (await request.json()) as ServiceInput;
      return HttpResponse.json(savedService(saved), { status: 201 });
    }),
    http.put(apiURL(`/admin/services/${current.id}`), () => {
      updates++;
      return HttpResponse.json(current);
    }),
  );
  const { user, router } = renderRoutes(
    routes,
    `/admin/services/${current.id}/duplicate`,
  );
  expect(
    await screen.findByRole("heading", { name: "Duplicate service" }),
  ).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue(
    current.name,
  );
  expect(screen.getByLabelText("LAN URL")).toHaveValue(
    "http://nas.example.test",
  );
  expect(screen.getByRole("switch", { name: "Visible" })).not.toBeChecked();
  expect(
    screen.getByRole("switch", { name: "Monitor this service" }),
  ).not.toBeChecked();
  expect(saved).toBeUndefined();
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/admin"));
  expect(saved).toMatchObject({
    name: current.name,
    isVisible: false,
    isFavorite: false,
    healthCheck: null,
  });
  expect(saved?.links).toEqual(
    current.links.map(({ label, url }) => ({ label, url })),
  );
  expect(saved).not.toHaveProperty("id");
  expect(updates).toBe(0);
});

it("pauses notifications for a saved monitored service and ends the pause", async () => {
  const current = {
    ...fixtureServices(1)[0]!,
    healthCheck: {
      url: "https://nas.example.test/health",
      intervalSeconds: 60,
    },
  };
  let until: string | null = null;
  let submitted: string | null = null;
  server.use(
    http.get(apiURL(`/admin/services/${current.id}`), () =>
      HttpResponse.json(current),
    ),
    http.get(apiURL(`/admin/services/${current.id}/maintenance`), () =>
      HttpResponse.json({ until }),
    ),
    http.put(
      apiURL(`/admin/services/${current.id}/maintenance`),
      async ({ request }) => {
        ({ until } = (await request.json()) as { until: string });
        submitted = until;
        return HttpResponse.json({ until });
      },
    ),
    http.delete(apiURL(`/admin/services/${current.id}/maintenance`), () => {
      until = null;
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { user } = renderRoutes(routes, `/admin/services/${current.id}`);
  const pause = await screen.findByRole("button", {
    name: "Pause notifications",
  });
  await user.click(screen.getByRole("combobox", { name: "Pause duration" }));
  await user.click(screen.getByRole("option", { name: "Choose a time" }));
  await user.click(pause);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Choose a future time within 30 days.",
  );
  await user.click(screen.getByRole("combobox", { name: "Pause duration" }));
  await user.click(screen.getByRole("option", { name: "1 hour" }));
  const before = Date.now();
  await user.click(pause);
  await screen.findByText(/Notifications paused until/);
  expect(submitted).not.toBeNull();
  expect(new Date(submitted!).getTime() - before).toBeGreaterThanOrEqual(
    3_599_000,
  );
  await user.click(screen.getByRole("button", { name: "End pause" }));
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "End pause" }),
    ).not.toBeInTheDocument(),
  );
  await user.click(screen.getByRole("combobox", { name: "Pause duration" }));
  await user.click(screen.getByRole("option", { name: "Choose a time" }));
  const future = new Date(Date.now() + 2 * 3600_000);
  const local = new Date(future.getTime() - future.getTimezoneOffset() * 60_000)
    .toISOString().slice(0, 16);
  fireEvent.change(screen.getByLabelText("End time"), { target: { value: local } });
  await user.click(pause);
  await screen.findByText(/Notifications paused until/);
  expect(submitted).toBe(new Date(local).toISOString());
});
