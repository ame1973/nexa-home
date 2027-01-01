import createClient from "openapi-fetch";
import { QueryClient } from "@tanstack/react-query";
import {
  clearPrivateCollections,
  clearPublicCollections,
  readCollapsed,
  writeCollapsed,
} from "@/lib/collections";
import type { components, paths } from "./schema";

export type Settings = components["schemas"]["Settings"];
export type SettingsInput = components["schemas"]["SettingsUpdate"];
export type Category = components["schemas"]["Category"];
export type CategoryInput = components["schemas"]["CategoryInput"];
export type Service = components["schemas"]["Service"];
export type ServiceInput = components["schemas"]["ServiceInput"];
export type HealthStatus = components["schemas"]["HealthStatus"];
export type HealthCheck = components["schemas"]["HealthCheck"];
export type Tag = components["schemas"]["Tag"];
export type Asset = components["schemas"]["Asset"];
export type Backup = components["schemas"]["Backup"];
export type Bootstrap =
  paths["/api/v1/public/bootstrap"]["get"]["responses"][200]["content"]["application/json"];
export type Me =
  paths["/api/v1/auth/me"]["get"]["responses"][200]["content"]["application/json"];

export function hasAlternativeLinks(data: Bootstrap | null | undefined) {
  return (
    data?.services.some((service) =>
      service.links.some(
        (link) => link.label === "lan" || link.label === "wan",
      ),
    ) ?? false
  );
}

type Envelope = components["schemas"]["Error"];

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public details: Record<string, unknown> = {},
    public requestId = "",
  ) {
    super(code);
    this.name = "ApiError";
  }
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (attempt, error) =>
        attempt < 1 && (!(error instanceof ApiError) || error.status >= 500),
    },
    mutations: { retry: false },
  },
});
const healthTags = new WeakMap<HealthStatus[], string>();
let csrfToken = "";
let authGeneration = 0;
const sessionSignal = "nexa.session-ended";
let sessionChannel: BroadcastChannel | null = null;
try {
  if (typeof window.BroadcastChannel === "function")
    sessionChannel = new window.BroadcastChannel("nexa-session");
} catch {
  // Storage events remain available where channels are disabled.
}
function announceSessionEnd() {
  try {
    sessionChannel?.postMessage("ended");
  } catch {
    /* The channel may be unavailable. */
  }
  try {
    localStorage.setItem(sessionSignal, "1");
    localStorage.removeItem(sessionSignal);
  } catch {
    // No credentials or catalog data are placed in the signal.
  }
}
function hasSessionContext() {
  const bootstrap = queryClient.getQueryData<Bootstrap | null>(["bootstrap"]);
  return !!(
    csrfToken ||
    queryClient.getQueryData(["me"]) ||
    bootstrap?.settings.accessMode === "private" ||
    hasAlternativeLinks(bootstrap)
  );
}
function applyBootstrapPreferences(data: Bootstrap) {
  const allowed = new Set(data.categories.map((category) => category.id));
  if (data.services.some((service) => service.isFavorite))
    allowed.add("favorites");
  if (data.services.some((service) => service.categoryId === null))
    allowed.add("other");
  if (data.settings.accessMode === "public") clearPrivateCollections();
  writeCollapsed(
    data.settings.accessMode,
    readCollapsed(data.settings.accessMode, allowed),
  );
}

function expireSession(
  refreshBootstrap: boolean,
  notify = true,
  peerRefresh = false,
) {
  const generation = ++authGeneration;
  clearPrivateCollections();
  const active = hasSessionContext();
  if (active) {
    queryClient.setQueryData(["session-end-reason"], "expired");
    if (notify) announceSessionEnd();
  }
  csrfToken = "";
  const cancelled = queryClient.cancelQueries({
    predicate: (query) =>
      query.queryKey[0] === "me" ||
      query.queryKey[0] === "admin" ||
      query.queryKey[0] === "health" ||
      (refreshBootstrap &&
        (query.queryKey[0] === "bootstrap" ||
          query.queryKey[0] === "peer-bootstrap")),
  });
  queryClient.setQueryData(["me"], null);
  queryClient.removeQueries({ queryKey: ["admin"] });
  queryClient.removeQueries({ queryKey: ["health"] });
  queryClient.getMutationCache().clear();
  queryClient.setQueryData(["bootstrap"], null);
  if (refreshBootstrap && peerRefresh) {
    const key = ["peer-bootstrap", generation] as const;
    void cancelled
      .then(() => {
        if (authGeneration !== generation) return;
        return queryClient
          .fetchQuery({
            queryKey: key,
            queryFn: ({ signal }) => api.bootstrap(signal, false),
            retry: false,
          })
          .then((data) => {
            if (
              data &&
              authGeneration === generation &&
              queryClient.getQueryData(["bootstrap"]) === null
            ) {
              applyBootstrapPreferences(data);
              queryClient.setQueryData(["bootstrap"], data);
            }
          })
          .finally(() => queryClient.removeQueries({ queryKey: key }));
      })
      .catch(() => {});
  } else if (refreshBootstrap) {
    void queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
  }
}
function expireFromOtherTab() {
  expireSession(true, false, true);
}
sessionChannel?.addEventListener("message", (event) => {
  if (event.data === "ended") expireFromOtherTab();
});
window.addEventListener("storage", (event) => {
  if (event.key === sessionSignal && event.newValue === "1")
    expireFromOtherTab();
});
const client = createClient<paths>({
  baseUrl: window.location.origin,
  credentials: "same-origin",
  fetch(request) {
    const timeout = request.url.includes("/backup/commit") ? 300_000 : 30_000;
    return fetch(request, {
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(timeout)]),
    });
  },
});
client.use({
  onResponse({ request, response }) {
    const path = new URL(request.url).pathname;
    if (
      response.status === 401 &&
      path !== "/api/v1/auth/login" &&
      path !== "/api/v1/auth/me" &&
      path !== "/api/v1/auth/password" &&
      path !== "/api/v1/public/bootstrap"
    ) {
      expireSession(true);
    }
    return response;
  },
  onRequest({ request }) {
    if (request.method !== "GET" && csrfToken)
      request.headers.set("X-CSRF-Token", csrfToken);
    return request;
  },
});

async function take<T>(
  request: Promise<{ data?: T; error?: Envelope; response: Response }>,
): Promise<T> {
  try {
    const result = await request;
    if (!result.response.ok) {
      const error = result.error?.error;
      throw new ApiError(
        result.response.status,
        error?.code ?? "INTERNAL_ERROR",
        error?.details ?? {},
        error?.requestId ?? result.response.headers.get("X-Request-ID") ?? "",
      );
    }
    if (result.response.status !== 204 && result.data === undefined)
      throw new ApiError(500, "INTERNAL_ERROR");
    // A 204 has no data; the generated return type preserves that distinction.
    return result.data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError")
      throw error;
    throw new ApiError(0, "NETWORK_ERROR");
  }
}

export async function clearSession(reason: "password" | null = null) {
  authGeneration++;
  if (hasSessionContext()) announceSessionEnd();
  clearPrivateCollections();
  csrfToken = "";
  await queryClient.cancelQueries();
  queryClient.removeQueries({ queryKey: ["admin"] });
  queryClient.removeQueries({ queryKey: ["health"] });
  queryClient.getMutationCache().clear();
  queryClient.setQueryData(["session-end-reason"], reason);
  queryClient.setQueryData(["me"], null);
  queryClient.setQueryData(["bootstrap"], null);
  await queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
}

export const api = {
  setupStatus: () => take(client.GET("/api/v1/setup/status")),
  setup: (
    body: paths["/api/v1/setup"]["post"]["requestBody"]["content"]["application/json"],
  ) => take(client.POST("/api/v1/setup", { body })),
  async login(username: string, password: string) {
    const result = await take(
      client.POST("/api/v1/auth/login", { body: { username, password } }),
    );
    const generation = ++authGeneration;
    clearPrivateCollections();
    csrfToken = result.csrfToken;
    const me = await api.me();
    if (me === null) {
      queryClient.setQueryData(["session-end-reason"], null);
      throw new ApiError(401, "COOKIE_BLOCKED");
    }
    if (generation !== authGeneration)
      throw new ApiError(401, "UNAUTHENTICATED");
    // Publish the session only after the private homepage has been refreshed;
    // otherwise the login redirect can race a cached unauthenticated bootstrap.
    await queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    if (generation !== authGeneration)
      throw new ApiError(401, "UNAUTHENTICATED");
    queryClient.setQueryData(["session-end-reason"], null);
    queryClient.setQueryData(["me"], me);
    return me;
  },
  async me(signal?: AbortSignal): Promise<Me | null> {
    try {
      const value = await take(client.GET("/api/v1/auth/me", { signal }));
      if (signal?.aborted)
        throw new DOMException("Request aborted", "AbortError");
      csrfToken = value.csrfToken;
      return value;
    } catch (error) {
      if (signal?.aborted)
        throw new DOMException("Request aborted", "AbortError");
      if (error instanceof ApiError && error.status === 401) {
        clearPrivateCollections();
        if (hasSessionContext()) expireSession(true);
        csrfToken = "";
        return null;
      }
      throw error;
    }
  },
  async logout() {
    try {
      await take(
        client.POST("/api/v1/auth/logout", {
          params: { header: { "X-CSRF-Token": csrfToken } },
        }),
      );
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
    }
    await clearSession();
  },
  async changePassword(currentPassword: string, newPassword: string) {
    try {
      await take(
        client.PUT("/api/v1/auth/password", {
          params: { header: { "X-CSRF-Token": csrfToken } },
          body: { currentPassword, newPassword },
        }),
      );
    } catch (error) {
      // A wrong current password and an expired cookie both use 401. Verify the
      // session before discarding private form state or treating it as expiry.
      if (
        error instanceof ApiError &&
        error.status === 401 &&
        (await api.me()) === null
      )
        expireSession(true);
      throw error;
    }
    await clearSession("password");
  },
  async bootstrap(
    signal?: AbortSignal,
    notify = true,
  ): Promise<Bootstrap | null> {
    const generation = authGeneration;
    try {
      const data = await take(
        client.GET("/api/v1/public/bootstrap", { signal }),
      );
      if (signal?.aborted || generation !== authGeneration)
        throw new DOMException("Request aborted", "AbortError");
      if (notify) applyBootstrapPreferences(data);
      return data;
    } catch (error) {
      if (signal?.aborted || generation !== authGeneration)
        throw new DOMException("Request aborted", "AbortError");
      if (error instanceof ApiError && error.status === 401) {
        if (!notify) return null;
        clearPublicCollections();
        if (!hasSessionContext()) announceSessionEnd();
        expireSession(false);
        return null;
      }
      throw error;
    }
  },
  async health(signal?: AbortSignal): Promise<HealthStatus[]> {
    const cached = queryClient.getQueryData<HealthStatus[]>(["health"]);
    const generation = authGeneration;
    const healthTag = cached && healthTags.get(cached);
    const headers =
      cached && healthTag ? { "If-None-Match": healthTag } : undefined;
    const result = await client.GET("/api/v1/public/health", {
      signal,
      headers,
    });
    if (signal?.aborted || generation !== authGeneration)
      throw new DOMException("Cancelled", "AbortError");
    if (result.response.status === 304 && cached && headers) return cached;
    const value = await take<HealthStatus[]>(Promise.resolve(result));
    const tag = result.response.headers.get("ETag");
    if (tag) healthTags.set(value, tag);
    return value;
  },
  healthOverview: (signal?: AbortSignal) =>
    take(client.GET("/api/v1/admin/health", { signal })),
  testHealthCheck: (body: HealthCheck, signal?: AbortSignal) =>
    take(
      client.POST("/api/v1/admin/health/test", {
        params: { header: { "X-CSRF-Token": csrfToken } },
        body,
        signal,
      }),
    ),
  notifications: (signal?: AbortSignal) =>
    take(client.GET("/api/v1/admin/notifications", { signal })),
  testNotification: () =>
    take(
      client.POST("/api/v1/admin/notifications/test", {
        params: { header: { "X-CSRF-Token": csrfToken } },
      }),
    ),
  settings: () => take(client.GET("/api/v1/admin/settings")),
  async saveSettings(body: SettingsInput) {
    const saved = await take(
      client.PUT("/api/v1/admin/settings", {
        body,
        params: { header: { "X-CSRF-Token": csrfToken } },
      }),
    );
    if (saved.accessMode === "private") clearPublicCollections();
    return saved;
  },
  categories: () => take(client.GET("/api/v1/admin/categories")),
  saveCategory: (body: CategoryInput, id?: string) =>
    id
      ? take(
          client.PUT("/api/v1/admin/categories/{id}", {
            params: { path: { id }, header: { "X-CSRF-Token": csrfToken } },
            body,
          }),
        )
      : take(
          client.POST("/api/v1/admin/categories", {
            params: { header: { "X-CSRF-Token": csrfToken } },
            body,
          }),
        ),
  deleteCategory: (id: string) =>
    take(
      client.DELETE("/api/v1/admin/categories/{id}", {
        params: { path: { id }, header: { "X-CSRF-Token": csrfToken } },
      }),
    ),
  reorderCategories: (ids: string[]) =>
    take(
      client.PUT("/api/v1/admin/categories/reorder", {
        params: { header: { "X-CSRF-Token": csrfToken } },
        body: { ids },
      }),
    ),
  tags: () => take(client.GET("/api/v1/admin/tags")),
  saveTag: (name: string, id?: string) =>
    id
      ? take(
          client.PUT("/api/v1/admin/tags/{id}", {
            params: { path: { id }, header: { "X-CSRF-Token": csrfToken } },
            body: { name },
          }),
        )
      : take(
          client.POST("/api/v1/admin/tags", {
            params: { header: { "X-CSRF-Token": csrfToken } },
            body: { name },
          }),
        ),
  deleteTag: (id: string) =>
    take(
      client.DELETE("/api/v1/admin/tags/{id}", {
        params: { path: { id }, header: { "X-CSRF-Token": csrfToken } },
      }),
    ),
  service: (id: string) =>
    take(
      client.GET("/api/v1/admin/services/{id}", { params: { path: { id } } }),
    ),
  serviceHealth: (id: string, signal?: AbortSignal) =>
    take(
      client.GET("/api/v1/admin/services/{id}/health", {
        params: { path: { id } },
        signal,
      }),
    ),
  maintenance: (id: string, signal?: AbortSignal) =>
    take(
      client.GET("/api/v1/admin/services/{id}/maintenance", {
        params: { path: { id } },
        signal,
      }),
    ),
  pauseNotifications: (id: string, until: string) =>
    take(
      client.PUT("/api/v1/admin/services/{id}/maintenance", {
        params: { path: { id }, header: { "X-CSRF-Token": csrfToken } },
        body: { until },
      }),
    ),
  resumeNotifications: (id: string) =>
    take(
      client.DELETE("/api/v1/admin/services/{id}/maintenance", {
        params: { path: { id }, header: { "X-CSRF-Token": csrfToken } },
      }),
    ),
  serviceHealthHistory: (id: string, signal?: AbortSignal) =>
    take(
      client.GET("/api/v1/admin/services/{id}/health/history", {
        params: { path: { id } },
        signal,
      }),
    ),
  servicePage: (
    query: NonNullable<
      paths["/api/v1/admin/services"]["get"]["parameters"]["query"]
    >,
    signal?: AbortSignal,
  ) =>
    take(client.GET("/api/v1/admin/services", { params: { query }, signal })),
  serviceOrder: (category: string | null) =>
    take(
      client.GET("/api/v1/admin/services/reorder", {
        params: { query: { category: category ?? "none" } },
      }),
    ),
  async services(signal?: AbortSignal): Promise<Service[]> {
    const first = await take(
      client.GET("/api/v1/admin/services", {
        params: { query: { page: 1, pageSize: 200 } },
        signal,
      }),
    );
    if (first.total < 0 || first.total > 5000)
      throw new ApiError(500, "INTERNAL_ERROR");
    const items = [...first.items];
    for (let page = 2; page <= Math.ceil(first.total / 200); page++) {
      const next = await take(
        client.GET("/api/v1/admin/services", {
          params: { query: { page, pageSize: 200 } },
          signal,
        }),
      );
      if (next.total !== first.total) throw new ApiError(409, "CONFLICT");
      items.push(...next.items);
    }
    if (
      items.length !== first.total ||
      new Set(items.map((item) => item.id)).size !== items.length
    )
      throw new ApiError(409, "CONFLICT");
    return items;
  },
  saveService: (body: ServiceInput, id?: string) =>
    id
      ? take(
          client.PUT("/api/v1/admin/services/{id}", {
            params: { path: { id }, header: { "X-CSRF-Token": csrfToken } },
            body,
          }),
        )
      : take(
          client.POST("/api/v1/admin/services", {
            params: { header: { "X-CSRF-Token": csrfToken } },
            body,
          }),
        ),
  previewServiceImport: (csv: string) =>
    take(
      client.POST("/api/v1/admin/services/import/preview", {
        params: { header: { "X-CSRF-Token": csrfToken } },
        body: { csv },
      }),
    ),
  commitServiceImport: (csv: string, fingerprint: string) =>
    take(
      client.POST("/api/v1/admin/services/import/commit", {
        params: { header: { "X-CSRF-Token": csrfToken } },
        body: { csv, fingerprint },
      }),
    ),
  batchServices: (body: components["schemas"]["BatchServicesInput"]) =>
    take(
      client.POST("/api/v1/admin/services/batch", {
        params: { header: { "X-CSRF-Token": csrfToken } },
        body,
      }),
    ),
  deleteService: (id: string) =>
    take(
      client.DELETE("/api/v1/admin/services/{id}", {
        params: { path: { id }, header: { "X-CSRF-Token": csrfToken } },
      }),
    ),
  reorderServices: (categoryId: string | null, ids: string[]) =>
    take(
      client.PUT("/api/v1/admin/services/reorder", {
        params: { header: { "X-CSRF-Token": csrfToken } },
        body: { categoryId, ids },
      }),
    ),
  upload: (file: File) =>
    take(
      client.POST("/api/v1/admin/assets", {
        params: { header: { "X-CSRF-Token": csrfToken } },
        body: { file },
        bodySerializer(body) {
          const form = new FormData();
          form.set("file", body.file, file.name);
          return form;
        },
      }),
    ),
  deleteAsset: (id: string) =>
    take(
      client.DELETE("/api/v1/admin/assets/{id}", {
        params: { path: { id }, header: { "X-CSRF-Token": csrfToken } },
      }),
    ),
  backupCapacity: (signal?: AbortSignal) =>
    take(client.GET("/api/v1/admin/backup/capacity", { signal })),
  export: (includeAssets = true) =>
    take(
      client.GET("/api/v1/admin/backup/export", {
        params: { query: { includeAssets } },
      }),
    ),
  // Preserve raw file JSON so the server can reject duplicate keys, not a parsed
  // and silently normalized object. Server validation remains the trust boundary.
  validate: (body: unknown) =>
    take(
      client.POST("/api/v1/admin/backup/validate", {
        params: { header: { "X-CSRF-Token": csrfToken } },
        body: body as Backup,
        bodySerializer: () =>
          typeof body === "string" ? body : JSON.stringify(body),
      }),
    ),
  restore: (importToken: string) =>
    take(
      client.POST("/api/v1/admin/backup/commit", {
        params: { header: { "X-CSRF-Token": csrfToken } },
        body: { importToken, replace: true },
      }),
    ),
  async icons() {
    // ponytail: the contract has no asset-list endpoint. Load the bounded backup
    // only when opening the library, then discard its base64 and configuration.
    const backup = await api.export();
    const used = new Set(backup.services.map((service) => service.iconAssetId));
    return backup.assets.map((asset) => ({
      id: asset.id,
      mimeType: asset.mimeType,
      byteSize:
        (asset.base64.length * 3) / 4 -
        (asset.base64.endsWith("==") ? 2 : asset.base64.endsWith("=") ? 1 : 0),
      url: `/assets/${asset.id}`,
      inUse: used.has(asset.id),
    }));
  },
};

export async function invalidateConfiguration() {
  await queryClient.invalidateQueries({
    predicate: (query) =>
      query.queryKey[0] === "admin" ||
      query.queryKey[0] === "bootstrap" ||
      query.queryKey[0] === "health",
  });
}
