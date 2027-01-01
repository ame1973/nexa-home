import { expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { routes } from "@/app/routes";
import { renderRoutes } from "@/test/render";
import { apiURL, denied, server } from "@/test/server";
import { bootstrap, csrf, fixtureId, fixtureServices } from "@/test/fixtures";
import { queryClient } from "@/lib/api/client";

it("redirects first run to protected setup and validates without sending invalid data", async () => {
  let calls = 0;
  server.use(
    http.get(apiURL("/setup/status"), () =>
      HttpResponse.json({ initialized: false }),
    ),
    http.post(apiURL("/setup"), () => {
      calls++;
      return HttpResponse.json({ initialized: true }, { status: 201 });
    }),
  );
  const { user, router } = renderRoutes(routes);
  await screen.findByRole("heading", { name: "Set up your home" });
  expect(router.state.location.pathname).toBe("/setup");
  expect(
    screen.getByRole("button", { name: "Create administrator" }),
  ).toBeDisabled();
  const username = screen.getByLabelText("Username");
  await user.type(username, " x");
  await user.tab();
  expect(username).toHaveAttribute("aria-invalid", "true");
  expect(
    await screen.findByText(
      "Use 3–40 characters without surrounding whitespace.",
    ),
  ).toBeVisible();
  expect(calls).toBe(0);
});
it("submits the one-time token and clears setup secrets after creating the administrator", async () => {
  let initialized = false;
  server.use(
    http.get(apiURL("/setup/status"), () => HttpResponse.json({ initialized })),
    http.post(apiURL("/setup"), async ({ request }) => {
      expect(await request.json()).toEqual({
        token: "T".repeat(43),
        username: "owner",
        password: "a strong test password",
      });
      initialized = true;
      return HttpResponse.json({ initialized: true }, { status: 201 });
    }),
  );
  const { user, router } = renderRoutes(routes, "/setup");
  await user.type(
    await screen.findByLabelText("One-time setup token"),
    "T".repeat(43),
  );
  await user.type(screen.getByLabelText("Username"), "owner");
  await user.type(screen.getByLabelText("Password"), "a strong test password");
  await user.type(
    screen.getByLabelText("Confirm password"),
    "a strong test password",
  );
  await user.click(
    screen.getByRole("button", { name: "Create administrator" }),
  );
  await screen.findByRole("heading", { name: "Sign in" });
  expect(router.state.location.pathname).toBe("/login");
  expect(screen.getByLabelText("Password")).toHaveValue("");
  expect(localStorage.getItem("nexa.appearance")).not.toContain("password");
});
it("shows generic invalid credentials without navigation or private cache persistence", async () => {
  server.use(http.post(apiURL("/auth/login"), () => denied()));
  const { user, router } = renderRoutes(
    routes,
    "/login?next=https://external.example.test",
  );
  await user.type(await screen.findByLabelText("Username"), "unknown");
  await user.type(screen.getByLabelText("Password"), "incorrect password");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(
    await screen.findByText("The username or password is incorrect."),
  ).toBeVisible();
  expect(router.state.location.pathname).toBe("/login");
  expect(queryClient.getQueryData(["me"])).toBeNull();
});
it("re-fetches private bootstrap after login so the return-to-home flow cannot redirect in a loop", async () => {
  let authenticated = false;
  server.use(
    http.get(apiURL("/public/bootstrap"), () =>
      authenticated
        ? HttpResponse.json({
            ...bootstrap,
            settings: { ...bootstrap.settings, accessMode: "private" },
          })
        : denied(),
    ),
    http.get(apiURL("/auth/me"), () =>
      authenticated
        ? HttpResponse.json({ username: "owner", csrfToken: csrf })
        : denied(),
    ),
    http.post(apiURL("/auth/login"), () => {
      authenticated = true;
      return HttpResponse.json({ csrfToken: csrf });
    }),
  );
  const { user, router } = renderRoutes(routes);
  await user.type(await screen.findByLabelText("Username"), "owner");
  await user.type(screen.getByLabelText("Password"), "a strong test password");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByRole("searchbox");
  expect(router.state.location.pathname).toBe("/");
  expect(
    screen.getAllByRole("link", { name: /Synology Photos/ })[0],
  ).toHaveAttribute("rel", "noopener noreferrer");
});
it("waits for private bootstrap before exposing the authenticated session", async () => {
  let authenticated = false;
  let refreshing = false;
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get(apiURL("/public/bootstrap"), async () => {
      if (!authenticated) return denied();
      refreshing = true;
      await pending;
      return HttpResponse.json({
        ...bootstrap,
        settings: { ...bootstrap.settings, accessMode: "private" },
      });
    }),
    http.get(apiURL("/auth/me"), () =>
      authenticated
        ? HttpResponse.json({ username: "owner", csrfToken: csrf })
        : denied(),
    ),
    http.post(apiURL("/auth/login"), () => {
      authenticated = true;
      return HttpResponse.json({ csrfToken: csrf });
    }),
  );
  const { user, router } = renderRoutes(routes);
  await user.type(await screen.findByLabelText("Username"), "owner");
  await user.type(screen.getByLabelText("Password"), "a strong test password");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  try {
    await waitFor(() => expect(refreshing).toBe(true));
    expect(queryClient.getQueryData(["me"])).toBeNull();
    expect(router.state.location.pathname).toBe("/login");
  } finally {
    release();
  }
  await screen.findByRole("searchbox");
  await waitFor(() => expect(router.state.location.pathname).toBe("/"));
});
it("filters local text with safe highlights and supports search shortcuts and Escape", async () => {
  let requests = 0;
  server.use(
    http.get(apiURL("/public/bootstrap"), () => {
      requests++;
      return HttpResponse.json(bootstrap);
    }),
  );
  const { user } = renderRoutes(routes);
  const search = await screen.findByRole("searchbox");
  await user.keyboard("/");
  expect(search).toHaveFocus();
  await user.type(search, "家庭");
  await screen.findByText("1 results");
  expect(screen.getAllByRole("link", { name: /Synology Photos/ })).toHaveLength(
    1,
  );
  expect(
    screen.queryByRole("link", { name: /Jellyfin/ }),
  ).not.toBeInTheDocument();
  expect(document.querySelector("mark")?.textContent).toBe("家庭");
  await user.keyboard("{Escape}");
  await screen.findByText("6 services");
  await user.type(search, "[[<script>");
  expect(await screen.findByText("No matching services")).toBeVisible();
  expect(document.querySelector("script")).toBeNull();
  expect(requests).toBe(1);
});
it("combines a visible tag with multi-term search and clears both without persisting filters", async () => {
  const photoTag = {
    id: fixtureId(11),
    name: "Photos",
    createdAt: bootstrap.tags[0]!.createdAt,
  };
  let requests = 0;
  server.use(
    http.get(apiURL("/public/bootstrap"), () => {
      requests++;
      return HttpResponse.json({
        ...bootstrap,
        tags: [...bootstrap.tags, photoTag],
        services: bootstrap.services.map((service, index) =>
          index === 0
            ? { ...service, tagIds: [...service.tagIds, photoTag.id] }
            : service,
        ),
      });
    }),
  );
  const { user } = renderRoutes(routes);
  const search = await screen.findByRole("searchbox");
  await user.click(screen.getByRole("combobox", { name: "Tags" }));
  await user.click(await screen.findByRole("option", { name: "Photos" }));
  expect(await screen.findByText("1 results")).toBeVisible();
  expect(screen.getByRole("link", { name: /Synology Photos/ })).toBeVisible();
  await user.type(search, "MEDIA 家庭");
  expect(await screen.findByText("1 results")).toBeVisible();
  await user.clear(search);
  await user.type(search, "Workspace 家庭");
  const empty = (
    await screen.findByText("No matching services")
  ).closest<HTMLElement>(".empty-state")!;
  await user.click(within(empty).getByRole("button", { name: "Clear" }));
  expect(await screen.findByText("6 services")).toBeVisible();
  expect(search).toHaveFocus();
  expect(screen.getByRole("combobox", { name: "Tags" })).toHaveTextContent(
    "All tags",
  );
  expect(requests).toBe(1);
  expect(JSON.stringify(localStorage)).not.toContain(photoTag.id);
  expect(JSON.stringify(sessionStorage)).not.toContain(photoTag.id);
});

it("navigates matching links with arrow keys and opens the first result only on an intentional Enter", async () => {
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  const { user } = renderRoutes(routes);
  const search = await screen.findByRole("searchbox");
  await user.type(search, "self-hosted");
  await screen.findByText("5 results");
  fireEvent.keyDown(search, { key: "Enter", isComposing: true });
  expect(click).not.toHaveBeenCalled();
  await user.keyboard("{ArrowDown}");
  const first = screen.getByRole("link", { name: /Jellyfin/ });
  const second = screen.getByRole("link", { name: /Immich/ });
  expect(first).toHaveFocus();
  await user.keyboard("{ArrowDown}");
  expect(second).toHaveFocus();
  await user.keyboard("{ArrowUp}");
  expect(first).toHaveFocus();
  await user.keyboard("{Escape}");
  expect(search).toHaveFocus();
  expect(search).toHaveValue("self-hosted");
  await user.keyboard("{Enter}");
  expect(click).toHaveBeenCalledOnce();
  expect(click.mock.instances[0]).toBe(first);
  await user.clear(search);
  await user.type(search, "no such service");
  await screen.findByText("No matching services");
  await user.keyboard("{Enter}");
  expect(click).toHaveBeenCalledOnce();
});

it("persists collapsed collections without hiding search results", async () => {
  const first = renderRoutes(routes);
  const media = await screen.findByRole("button", { name: "Media" });
  const mediaSection = media.closest("section")!;
  expect(
    within(mediaSection).getByRole("link", { name: /Home Assistant/ }),
  ).toBeVisible();
  await first.user.click(media);
  await first.user.click(screen.getByRole("button", { name: "Favorites" }));
  expect(media).toHaveAttribute("aria-expanded", "false");
  expect(
    within(mediaSection).queryByRole("link", { name: /Home Assistant/ }),
  ).not.toBeInTheDocument();
  expect(
    JSON.parse(localStorage.getItem("nexa.collapsedCollections")!),
  ).toEqual([fixtureId(1), "favorites"]);
  expect(localStorage.getItem("nexa.collapsedCollections")).not.toContain(
    "Home Assistant",
  );
  await first.user.type(screen.getByRole("searchbox"), "Home Assistant");
  expect(
    await screen.findByRole("link", { name: /Home Assistant/ }),
  ).toBeVisible();
  await first.user.keyboard("{Escape}");
  expect(screen.getByRole("button", { name: "Media" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  first.unmount();
  const second = renderRoutes(routes);
  expect(await screen.findByRole("button", { name: "Media" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await second.user.click(screen.getByRole("button", { name: "Media" }));
  expect(screen.getByRole("button", { name: "Media" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  expect(
    within(
      screen.getByRole("button", { name: "Media" }).closest("section")!,
    ).getByRole("link", { name: /Home Assistant/ }),
  ).toBeVisible();
});

it("keeps private collection preferences only in memory and clears legacy storage", async () => {
  const data = {
    ...bootstrap,
    settings: { ...bootstrap.settings, accessMode: "private" as const },
  };
  server.use(
    http.get(apiURL("/public/bootstrap"), () => HttpResponse.json(data)),
  );
  localStorage.setItem(
    "nexa.collapsedCollections",
    JSON.stringify([fixtureId(1)]),
  );
  sessionStorage.setItem(
    "nexa.privateCollapsedCollections",
    JSON.stringify([fixtureId(1)]),
  );
  const first = renderRoutes(routes);
  const media = await screen.findByRole("button", { name: "Media" });
  expect(localStorage.getItem("nexa.collapsedCollections")).toBeNull();
  expect(sessionStorage.getItem("nexa.privateCollapsedCollections")).toBeNull();
  await first.user.click(media);
  expect(media).toHaveAttribute("aria-expanded", "false");
  expect(localStorage.getItem("nexa.collapsedCollections")).toBeNull();
  expect(sessionStorage.getItem("nexa.privateCollapsedCollections")).toBeNull();
  first.unmount();
  renderRoutes(routes);
  expect(await screen.findByRole("button", { name: "Media" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
});

it("ignores corrupt collapsed collection preferences and works without browser storage", async () => {
  localStorage.setItem("nexa.collapsedCollections", "[invalid");
  const first = renderRoutes(routes);
  expect(await screen.findByRole("button", { name: "Media" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  first.unmount();
  const get = Storage.prototype.getItem;
  const set = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(function (
    this: Storage,
    key,
  ) {
    if (key === "nexa.collapsedCollections") throw new Error("unavailable");
    return get.call(this, key);
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
    this: Storage,
    key,
    value,
  ) {
    if (key === "nexa.collapsedCollections") throw new Error("unavailable");
    return set.call(this, key, value);
  });
  const { user } = renderRoutes(routes);
  const media = await screen.findByRole("button", { name: "Media" });
  await user.click(media);
  expect(media).toHaveAttribute("aria-expanded", "false");
});

it("keeps collections ordered and does not rescan services on search changes", async () => {
  const [media, workspace] = bootstrap.categories;
  const empty = { ...media!, id: fixtureId(3), name: "Empty" };
  let data = { ...bootstrap, categories: [workspace!, empty, media!] };
  server.use(
    http.get(apiURL("/public/bootstrap"), () => HttpResponse.json(data)),
  );
  renderRoutes(routes);
  const search = await screen.findByRole("searchbox");
  await screen.findByText("6 services");
  const collections = () =>
    Array.from(document.querySelectorAll(".home-collections > section")).map(
      (section) => ({
        heading: section.querySelector("h2")?.textContent,
        services: Array.from(section.querySelectorAll("h3")).map(
          (item) => item.textContent,
        ),
      }),
    );
  expect(collections()).toEqual([
    { heading: "Favorites", services: ["Synology Photos", "Jellyfin"] },
    { heading: "Workspace", services: ["Jellyfin", "Paperless"] },
    { heading: "Media", services: ["Synology Photos", "Home Assistant"] },
    { heading: "Other", services: ["Immich", "AdGuard"] },
  ]);

  const cached = queryClient.getQueryData<typeof bootstrap>(["bootstrap"]);
  expect(cached).toBeDefined();
  const scans = vi.spyOn(cached!.services, "filter");
  fireEvent.change(search, { target: { value: "Jellyfin" } });
  await screen.findByText("1 results");
  expect(collections()).toEqual([
    { heading: "Search", services: ["Jellyfin"] },
  ]);
  expect(scans).not.toHaveBeenCalled();
  scans.mockRestore();
  fireEvent.change(search, { target: { value: "" } });
  await screen.findByText("6 services");

  data = {
    ...data,
    categories: [{ ...media!, name: "Updated Media" }, workspace!, empty],
    services: data.services.map((service) =>
      service.name === "Jellyfin"
        ? { ...service, categoryId: media!.id, isFavorite: false }
        : service,
    ),
  };
  await queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
  await screen.findByRole("heading", { name: "Updated Media" });
  expect(collections()).toEqual([
    { heading: "Favorites", services: ["Synology Photos"] },
    {
      heading: "Updated Media",
      services: ["Synology Photos", "Jellyfin", "Home Assistant"],
    },
    { heading: "Workspace", services: ["Paperless"] },
    { heading: "Other", services: ["Immich", "AdGuard"] },
  ]);
});

it("does not rerender every unchanged service before deferred search results", async () => {
  let services = fixtureServices(100);
  server.use(
    http.get(apiURL("/public/bootstrap"), () =>
      HttpResponse.json({ ...bootstrap, services }),
    ),
  );
  renderRoutes(routes);
  const search = await screen.findByRole("searchbox");
  await screen.findByText("100 services");
  const foreground = vi.spyOn(window.NexaTheme, "foreground");
  fireEvent.change(search, { target: { value: "Jellyfin" } });
  await screen.findByText("1 results");
  expect(document.querySelector("mark")).toHaveTextContent("Jellyfin");
  expect(foreground.mock.calls.length).toBeLessThan(10);

  services = services.map((service) =>
    service.name === "Jellyfin"
      ? {
          ...service,
          name: "Jellyfin Updated",
          description: "Updated details",
          links: service.links.map((link) => ({
            ...link,
            url: "https://updated.example.test",
          })),
        }
      : service,
  );
  await queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
  const updated = await screen.findByRole("link", { name: /Jellyfin Updated/ });
  expect(updated).toHaveTextContent("Updated details");
  expect(updated).toHaveAttribute("href", "https://updated.example.test");
  expect(updated.querySelector("mark")).toHaveTextContent("Jellyfin");
});
it("avoids rerendering unchanged services when health polling has failed", async () => {
  const services = fixtureServices(100);
  server.use(
    http.get(apiURL("/public/bootstrap"), () =>
      HttpResponse.json({
        ...bootstrap,
        services,
        health: services.map((service) => ({
          serviceId: service.id,
          status: "up",
          checkedAt: null,
        })),
      }),
    ),
    http.get(apiURL("/public/health"), () => denied(500, "INTERNAL_ERROR")),
  );
  renderRoutes(routes);
  const search = await screen.findByRole("searchbox");
  await waitFor(() => {
    expect(queryClient.getQueryState(["health"])?.status).toBe("error");
    const rendered = document.querySelectorAll("a.service-link");
    expect(rendered.length).toBeGreaterThan(0);
    expect(screen.getAllByText("Status unknown")).toHaveLength(rendered.length);
  });
  const foreground = vi.spyOn(window.NexaTheme, "foreground");
  fireEvent.change(search, { target: { value: "Jellyfin" } });
  await screen.findByText("1 results");
  expect(screen.getByText("Status unknown")).toBeVisible();
  expect(foreground.mock.calls.length).toBeLessThan(10);
});
it("shows fresh health results, updates them, and marks failures unknown", async () => {
  const serviceId = bootstrap.services[0]!.id;
  let result = {
    serviceId,
    status: "up" as "up" | "down",
    checkedAt: "2026-01-01T00:00:00.000000000Z",
  };
  let fail = false;
  server.use(
    http.get(apiURL("/public/bootstrap"), () =>
      HttpResponse.json({
        ...bootstrap,
        health: [{ serviceId, status: "unknown", checkedAt: null }],
      }),
    ),
    http.get(apiURL("/public/health"), () =>
      fail ? denied(500, "INTERNAL_ERROR") : HttpResponse.json([result]),
    ),
  );
  const { user } = renderRoutes(routes);
  const available = await screen.findAllByText("Available");
  expect(available[0]?.closest(".health-status")).toHaveAttribute(
    "title",
    expect.stringContaining("Last checked:"),
  );
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "Synology" },
  });
  await screen.findByText("1 results");
  result = { ...result, status: "down" };
  await queryClient.invalidateQueries({ queryKey: ["health"] });
  expect((await screen.findAllByText("Unavailable")).length).toBeGreaterThan(0);
  fail = true;
  await queryClient.invalidateQueries({ queryKey: ["health"] });
  expect((await screen.findAllByText("Status unknown")).length).toBeGreaterThan(
    0,
  );
  await user.click(screen.getByRole("button", { name: "Language" }));
  await user.click(screen.getByRole("menuitemradio", { name: "繁體中文" }));
  expect((await screen.findAllByText("狀態未知")).length).toBeGreaterThan(0);
});

it("does not poll health or session when neither monitoring nor alternative links are present", async () => {
  let calls = 0;
  let sessionCalls = 0;
  server.use(
    http.get(apiURL("/public/health"), () => {
      calls++;
      return HttpResponse.json([]);
    }),
    http.get(apiURL("/auth/me"), () => {
      sessionCalls++;
      return denied();
    }),
  );
  renderRoutes(routes);
  await screen.findByRole("searchbox");
  expect(calls).toBe(0);
  expect(sessionCalls).toBe(0);
});

it("shows alternative links only after a fresh administrator session check", async () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const service = bootstrap.services[0]!;
  const withAlternatives = {
    ...bootstrap,
    services: bootstrap.services.map((item) =>
      item.id === service.id
        ? {
            ...item,
            links: [
              ...item.links,
              {
                id: fixtureId(31000),
                label: "lan" as const,
                url: "http://192.0.2.10:8080",
              },
              {
                id: fixtureId(31001),
                label: "wan" as const,
                url: "https://wan.example.test",
              },
            ],
          }
        : item,
    ),
  };
  server.use(
    http.get(apiURL("/public/bootstrap"), () =>
      HttpResponse.json(withAlternatives),
    ),
    http.get(apiURL("/auth/me"), async () => {
      await gate;
      return HttpResponse.json({ username: "owner", csrfToken: csrf });
    }),
  );
  renderRoutes(routes);
  await screen.findByRole("searchbox");
  expect(
    screen.queryByRole("link", { name: "LAN URL: Synology Photos" }),
  ).not.toBeInTheDocument();
  release();
  const lan = await screen.findAllByRole("link", {
    name: "LAN URL: Synology Photos",
  });
  expect(lan).toHaveLength(2);
  for (const link of lan) {
    expect(link).toHaveAttribute("href", "http://192.0.2.10:8080");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
  expect(
    screen.getAllByRole("link", { name: "WAN URL: Synology Photos" }),
  ).toHaveLength(2);
  for (const link of screen
    .getAllByRole("link", { name: /Synology Photos/ })
    .filter((item) => item.classList.contains("service-link"))) {
    expect(link).toHaveAttribute("href", "https://service-1.example.test");
  }
  expect(JSON.stringify(localStorage)).not.toContain("192.0.2.10");
});

it("hides alternative links when session verification fails", async () => {
  const service = bootstrap.services[0]!;
  let fail = false;
  server.use(
    http.get(apiURL("/public/bootstrap"), () =>
      HttpResponse.json({
        ...bootstrap,
        services: bootstrap.services.map((item) =>
          item.id === service.id
            ? {
                ...item,
                links: [
                  ...item.links,
                  {
                    id: fixtureId(31000),
                    label: "lan",
                    url: "http://192.0.2.10:8080",
                  },
                ],
              }
            : item,
        ),
      }),
    ),
    http.get(apiURL("/auth/me"), () =>
      fail
        ? denied(500, "INTERNAL_ERROR")
        : HttpResponse.json({ username: "owner", csrfToken: csrf }),
    ),
  );
  const { user } = renderRoutes(routes);
  expect(
    await screen.findAllByRole("link", { name: "LAN URL: Synology Photos" }),
  ).toHaveLength(2);
  fail = true;
  await queryClient.invalidateQueries({ queryKey: ["me"] });
  await waitFor(() =>
    expect(
      screen.queryByRole("link", { name: "LAN URL: Synology Photos" }),
    ).not.toBeInTheDocument(),
  );
  expect(await screen.findByRole("alert")).toBeVisible();
  fail = false;
  await user.click(screen.getByRole("button", { name: "Retry" }));
  expect(
    await screen.findAllByRole("link", { name: "LAN URL: Synology Photos" }),
  ).toHaveLength(2);
});

it("clears cached alternative URLs when the first session check expires", async () => {
  let bootstrapCalls = 0;
  const service = bootstrap.services[0]!;
  server.use(
    http.get(apiURL("/public/bootstrap"), () => {
      bootstrapCalls++;
      return HttpResponse.json(
        bootstrapCalls === 1
          ? {
              ...bootstrap,
              services: bootstrap.services.map((item) =>
                item.id === service.id
                  ? {
                      ...item,
                      links: [
                        ...item.links,
                        {
                          id: fixtureId(31000),
                          label: "lan",
                          url: "http://192.0.2.10:8080",
                        },
                      ],
                    }
                  : item,
              ),
            }
          : bootstrap,
      );
    }),
    http.get(apiURL("/auth/me"), () => denied()),
  );
  renderRoutes(routes);
  await waitFor(() => expect(bootstrapCalls).toBeGreaterThanOrEqual(2));
  await waitFor(() =>
    expect(
      JSON.stringify(queryClient.getQueryData(["bootstrap"])),
    ).not.toContain("192.0.2.10"),
  );
  expect(
    screen.queryByRole("link", { name: "LAN URL: Synology Photos" }),
  ).not.toBeInTheDocument();
  expect(queryClient.getQueryData(["session-end-reason"])).toBe("expired");
});

it("opens alternative links in the same tab when the service requests it", async () => {
  const service = bootstrap.services[0]!;
  server.use(
    http.get(apiURL("/public/bootstrap"), () =>
      HttpResponse.json({
        ...bootstrap,
        services: bootstrap.services.map((item) =>
          item.id === service.id
            ? {
                ...item,
                openMode: "same_tab",
                links: [
                  ...item.links,
                  {
                    id: fixtureId(31000),
                    label: "lan",
                    url: "http://192.0.2.10:8080",
                  },
                ],
              }
            : item,
        ),
      }),
    ),
    http.get(apiURL("/auth/me"), () =>
      HttpResponse.json({ username: "owner", csrfToken: csrf }),
    ),
  );
  renderRoutes(routes);
  for (const link of await screen.findAllByRole("link", {
    name: "LAN URL: Synology Photos",
  })) {
    expect(link).not.toHaveAttribute("target");
    expect(link).not.toHaveAttribute("rel");
  }
});

it("localizes the full homepage without storing private names or URLs", async () => {
  const { user } = renderRoutes(routes);
  await screen.findByRole("searchbox");
  await user.click(screen.getByRole("button", { name: "Language" }));
  await user.click(screen.getByRole("menuitemradio", { name: "繁體中文" }));
  expect(await screen.findByRole("searchbox", { name: "搜尋" })).toBeVisible();
  expect(document.documentElement.lang).toBe("zh-Hant");
  expect(localStorage.getItem("nexa.locale")).toBe("zh-Hant");
  expect(JSON.stringify(localStorage)).not.toContain("Synology");
  expect(JSON.stringify(localStorage)).not.toContain("example.test");
});
it("guards management pages and reports initial failures with a retry action", async () => {
  const { router } = renderRoutes(routes, "/admin");
  await screen.findByRole("heading", { name: "Sign in" });
  expect(router.state.location.pathname).toBe("/login");
  await waitFor(() =>
    expect(
      screen.queryByRole("heading", { name: "Dashboard" }),
    ).not.toBeInTheDocument(),
  );
});
it("does not render an anonymous private homepage when bootstrap fails", async () => {
  server.use(
    http.get(apiURL("/public/bootstrap"), () => denied(500, "INTERNAL_ERROR")),
  );
  queryClient.setQueryDefaults(["bootstrap"], { retry: false });
  renderRoutes(routes);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The server could not complete this request.",
  );
  expect(screen.getByRole("button", { name: "Retry" })).toBeVisible();
  expect(screen.queryByText("Synology Photos")).not.toBeInTheDocument();
});

it("switches card destinations only for a verified administrator and falls back to primary", async () => {
  let authorized = true;
  const service = bootstrap.services[0]!;
  const withAlternatives = {
    ...bootstrap,
    services: bootstrap.services.map((item) =>
      item.id !== service.id
        ? item
        : {
            ...item,
            links: [
              ...item.links,
              {
                id: fixtureId(31000),
                label: "lan" as const,
                url: "http://192.0.2.10:8080",
              },
            ],
          },
    ),
  };
  server.use(
    http.get(apiURL("/public/bootstrap"), () =>
      HttpResponse.json(withAlternatives),
    ),
    http.get(apiURL("/auth/me"), () =>
      authorized
        ? HttpResponse.json({
            username: "owner",
            csrfToken: csrf,
            recommendedLinkMode: "lan",
          })
        : denied(500, "INTERNAL_ERROR"),
    ),
  );
  const { user } = renderRoutes(routes);
  const mode = await screen.findByRole("combobox", {
    name: "Open links using",
  });
  await user.click(mode);
  await user.click(screen.getByRole("option", { name: /Automatic/ }));
  const cards = screen
    .getAllByRole("link", { name: /Synology Photos/ })
    .filter((item) => item.classList.contains("service-link"));
  expect(cards).toHaveLength(2);
  for (const card of cards)
    expect(card).toHaveAttribute("href", "http://192.0.2.10:8080");
  expect(localStorage.getItem("nexa.linkMode")).toBe("auto");
  expect(JSON.stringify(localStorage)).not.toContain("192.0.2.10");
  await user.click(mode);
  await user.click(screen.getByRole("option", { name: "WAN URL" }));
  for (const card of cards)
    expect(card).toHaveAttribute("href", "https://service-1.example.test");
  await user.click(mode);
  await user.click(screen.getByRole("option", { name: "LAN URL" }));
  authorized = false;
  await queryClient.invalidateQueries({ queryKey: ["me"] });
  await waitFor(() =>
    expect(
      screen.queryByRole("combobox", { name: "Open links using" }),
    ).not.toBeInTheDocument(),
  );
  const publicCards = screen
    .getAllByRole("link", { name: /Synology Photos/ })
    .filter((item) => item.classList.contains("service-link"));
  expect(publicCards).toHaveLength(2);
  for (const card of publicCards)
    expect(card).toHaveAttribute("href", "https://service-1.example.test");
});

it("keeps dashboard search, widgets and ordering independent", async () => {
  const { user } = renderRoutes(routes);
  await user.click(
    await screen.findByRole("button", { name: "Customize homepage" }),
  );
  const dialog = within(screen.getByRole("dialog"));
  await user.click(dialog.getByRole("button", { name: /Add/ }));
  await user.clear(dialog.getByLabelText("Name"));
  await user.type(dialog.getByLabelText("Name"), "Cinema");
  await user.click(dialog.getByLabelText("Media"));
  await user.click(dialog.getByLabelText("Clock"));
  await user.click(dialog.getByLabelText("Recently opened"));
  await user.click(dialog.getByRole("button", { name: "Save changes" }));
  expect(screen.getByRole("button", { name: "Cinema" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(screen.queryByText("Jellyfin")).toBeNull();
  expect(
    screen.getByRole("heading", { name: "Recently opened" }),
  ).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Arrange services" }));
  await user.click(
    screen.getByRole("button", { name: "Move down Synology Photos" }),
  );
  expect(
    screen
      .getAllByRole("link")
      .filter((a) => a.classList.contains("service-link"))[0],
  ).toHaveTextContent("Home Assistant");
  await user.click(screen.getByRole("button", { name: "Homepage" }));
  expect(screen.getAllByText("Jellyfin").length).toBeGreaterThan(0);
  expect(screen.queryByRole("heading", { name: "Recently opened" })).toBeNull();
});

it("searches beyond rendered batches and advances keyboard focus across them", async () => {
  const services = fixtureServices(150);
  server.use(
    http.get(apiURL("/public/bootstrap"), () =>
      HttpResponse.json({ ...bootstrap, services }),
    ),
  );
  renderRoutes(routes);
  const input = await screen.findByRole("searchbox");
  await screen.findByText("150 services");
  expect(document.querySelectorAll(".service-link").length).toBeLessThan(150);
  fireEvent.change(input, { target: { value: "Service 150" } });
  await screen.findByText("1 results");
  expect(document.querySelector("a.service-link")).toHaveTextContent(
    "Service 150",
  );
  fireEvent.change(input, { target: { value: "Service" } });
  await screen.findByText("149 results");
  const links = () => document.querySelectorAll("a.service-link");
  expect(links()).toHaveLength(24);
  fireEvent.keyDown(links()[23]!, { key: "ArrowDown" });
  expect(links()).toHaveLength(48);
  expect(links()[24]).toHaveFocus();
});
