import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, Navigate } from "react-router-dom";
import { ChevronDown, Search, Star, X } from "lucide-react";
import { useAppData, useMe } from "@/app/root";
import { useI18n, usePreferences } from "@/app/preferences";
import { legacyLayout } from "@/lib/themes";
import { HomeArt } from "@/components/home-art";
import { filterServices, searchIndex } from "@/lib/search";
import { readCollapsed, writeCollapsed } from "@/lib/collections";
import { isLinkMode, readLinkMode, writeLinkMode } from "@/lib/link-mode";
import {
  api,
  ApiError,
  hasAlternativeLinks,
  type HealthStatus,
  type Service,
} from "@/lib/api/client";
import { Icon } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState, ErrorState } from "@/components/common";
import { BoardControls, BoardWidgets, SortGrid } from "@/components/boards";
import {
  boardServices,
  readBoards,
  saveBoards,
  recordVisit,
  type Boards,
  type Board,
} from "@/lib/boards";
import { ServiceGrid } from "@/components/service-grid";
import { ServiceTile } from "@/components/service-tile";

type CollectionGroup = {
  id: string;
  name: string | null;
  icon: string;
  services: Service[];
};

function CollectionGroups({
  favorites,
  groups,
  visible,
  mode,
  custom,
  grid,
}: {
  favorites: Service[];
  groups: CollectionGroup[];
  visible: boolean;
  mode: "public" | "private";
  custom: boolean;
  grid(services: Service[], sortable?: boolean): ReactNode;
}) {
  const { t } = useI18n();
  const allowed = new Set([
    ...groups.map((group) => group.id),
    ...(favorites.length ? ["favorites"] : []),
  ]);
  const [collapsed, setCollapsed] = useState(() =>
    custom ? new Set<string>() : readCollapsed(mode, allowed),
  );
  useEffect(() => {
    if (!custom) writeCollapsed(mode, collapsed);
  }, [mode, collapsed, custom]);
  const toggle = (id: string) => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  if (!visible) return null;
  return [
    ...(favorites.length
      ? [
          {
            id: "favorites",
            name: t("favorites"),
            icon: "",
            services: favorites,
          },
        ]
      : []),
    ...groups,
  ].map((group) => (
    <section className="collection" key={group.id}>
      <div className="collection-heading">
        <h2>
          <button
            type="button"
            className="collection-toggle"
            aria-expanded={!collapsed.has(group.id)}
            aria-controls={`collection-${group.id}`}
            onClick={() => toggle(group.id)}
          >
            <ChevronDown
              className="collection-chevron"
              size={18}
              aria-hidden="true"
            />
            {group.id === "favorites" ? (
              <Star size={18} aria-hidden="true" />
            ) : (
              <Icon name={group.icon} size={18} />
            )}
            <bdi>{group.name ?? t("other")}</bdi>
          </button>
        </h2>
        <span className="collection-count">{group.services.length}</span>
      </div>
      <div id={`collection-${group.id}`} hidden={collapsed.has(group.id)}>
        {!collapsed.has(group.id) &&
          grid(group.services, group.id !== "favorites")}
      </div>
    </section>
  ));
}

export function HomePage() {
  const { bootstrap } = useAppData();
  return <HomeContent key={bootstrap.data?.settings.accessMode ?? "pending"} />;
}

function Welcome({ subtitle }: { subtitle: string }) {
  const { t, locale } = useI18n();
  const { safeMode, preview, personal, sharedAppearance } = usePreferences();
  const style = preview ?? personal ?? sharedAppearance;
  const layout = safeMode
    ? "future-glass"
    : (style.layoutPreset ?? legacyLayout(style.themePreset));
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const next = new Date(now);
    next.setHours(now.getHours() + 1, 0, 0, 0);
    const timer = window.setTimeout(
      () => setNow(new Date()),
      Math.max(0, next.getTime() - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [now]);
  const hour = now.getHours();
  const greeting =
    hour >= 5 && hour < 12
      ? "goodMorning"
      : hour >= 12 && hour < 18
        ? "goodAfternoon"
        : "goodEvening";
  return (
    <>
      <div className="hero-copy">
        <time className="home-date">
          {now.toLocaleDateString(locale, {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </time>
        <h1>{t(greeting)}</h1>
        {subtitle && <p dir="auto">{subtitle}</p>}
      </div>
      <HomeArt layout={layout} />
    </>
  );
}

function HomeContent() {
  const { setup, bootstrap } = useAppData();
  const hasAlternatives = useMemo(
    () => hasAlternativeLinks(bootstrap.data),
    [bootstrap.data],
  );
  const session = useMe(hasAlternatives, true);
  const refetchSession = session.refetch;
  useEffect(() => {
    if (hasAlternatives) void refetchSession();
  }, [hasAlternatives, bootstrap.dataUpdatedAt, refetchSession]);
  const showAlternatives =
    hasAlternatives &&
    !!session.data &&
    !session.isError &&
    session.fetchStatus !== "paused" &&
    session.dataUpdatedAt >= bootstrap.dataUpdatedAt;
  const health = useQuery({
    queryKey: ["health"],
    structuralSharing: false,
    queryFn: ({ signal }) => api.health(signal),
    enabled: (bootstrap.data?.health.length ?? 0) > 0,
    staleTime: 0,
    refetchInterval: 15_000,
    retry: false,
  });
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("all");
  const [linkMode, setLinkMode] = useState(readLinkMode);
  const selectedTag = bootstrap.data?.tags.some((item) => item.id === tag)
    ? tag
    : "all";
  const deferred = useDeferredValue(query);
  const input = useRef<HTMLInputElement>(null);
  const resultSection = useRef<HTMLElement>(null);
  const resultLinks = () =>
    Array.from(
      resultSection.current?.querySelectorAll<HTMLAnchorElement>(
        "a.service-link[href]",
      ) ?? [],
    );
  const isPublic = bootstrap.data?.settings.accessMode === "public";
  const [boards, setBoards] = useState(() => readBoards(isPublic));
  const [sorting, setSorting] = useState(false);
  const board = boards.items[boards.active]!;
  const save = (next: Boards) => {
    if (isPublic) saveBoards(next);
    setBoards(next);
  };
  const update = (next: Board) =>
    save({
      ...boards,
      items: boards.items.map((b, i) => (i === boards.active ? next : b)),
    });
  const services = useMemo(
    () => boardServices(bootstrap.data?.services ?? [], board),
    [bootstrap.data, board],
  );
  const index = useMemo(
    () => (bootstrap.data ? searchIndex({ ...bootstrap.data, services }) : []),
    [bootstrap.data, services],
  );
  const results = useMemo(() => {
    const matches = filterServices(index, deferred);
    return selectedTag === "all"
      ? matches
      : matches.filter((service) => service.tagIds.includes(selectedTag));
  }, [index, deferred, selectedTag]);

  const categories = bootstrap.data?.categories;
  const collections = useMemo(() => {
    const favorites: Service[] = [];
    const byCategory = new Map<string | null, Service[]>();
    for (const service of services ?? []) {
      if (service.isFavorite) favorites.push(service);
      const group = byCategory.get(service.categoryId);
      if (group) group.push(service);
      else byCategory.set(service.categoryId, [service]);
    }
    const groups = [
      ...(categories ?? []).map((category) => ({
        id: category.id,
        name: category.name,
        icon: category.icon,
        services: byCategory.get(category.id) ?? [],
      })),
      {
        id: "other",
        name: null,
        icon: "layout-grid",
        services: byCategory.get(null) ?? [],
      },
    ].filter((group) => group.services.length > 0);
    return { favorites, groups };
  }, [services, categories]);
  const statuses = useMemo(() => {
    const data = bootstrap.data;
    if (!data) return new Map<string, HealthStatus>();
    const monitored = new Set(data.health.map((status) => status.serviceId));
    const latest =
      health.data && health.dataUpdatedAt >= bootstrap.dataUpdatedAt
        ? health.data
        : data.health;
    return new Map(
      latest
        .filter((status) => monitored.has(status.serviceId))
        .map((status) => [
          status.serviceId,
          health.isError || health.fetchStatus === "paused"
            ? { ...status, status: "unknown" as const }
            : status,
        ]),
    );
  }, [
    bootstrap.data,
    bootstrap.dataUpdatedAt,
    health.data,
    health.dataUpdatedAt,
    health.isError,
    health.fetchStatus,
  ]);
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (document.querySelector('[role="dialog"],[role="alertdialog"]'))
        return;
      const typing = target?.closest(
        'input,textarea,select,[contenteditable="true"],[role="combobox"]',
      );
      if (
        (event.key === "/" &&
          !typing &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey) ||
        (event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey))
      ) {
        event.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  if (!setup.data?.initialized) return <Navigate to="/setup" replace />;
  if (bootstrap.isError)
    return (
      <main id="main" className="page">
        <ErrorState
          error={bootstrap.error}
          retry={() => {
            void bootstrap.refetch();
          }}
        />
      </main>
    );
  if (bootstrap.data === null) return <Navigate to="/login?next=%2F" replace />;
  if (!bootstrap.data)
    return (
      <main id="main" className="page" aria-busy="true">
        <div role="status" className="sr-only">
          {t("loading")}
        </div>
        <Skeleton className="mx-auto mb-12 h-24 max-w-xl" />
        <div className="service-grid">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-40 rounded-2xl" />
          ))}
        </div>
      </main>
    );
  const data = bootstrap.data;
  const active = deferred.trim() !== "" || selectedTag !== "all";
  const { favorites, groups } = collections;
  const visit = (event: React.MouseEvent) => {
    if (event.button > 1 || !(event.target instanceof Element)) return;
    const id = event.target.closest<HTMLAnchorElement>(
      "a[data-service-id][href]",
    )?.dataset.serviceId;
    if (!id || !services.some((s) => s.id === id)) return;
    const next = recordVisit(board, id);
    if (next !== board) update(next);
  };

  const renderTile = (service: Service) => (
    <ServiceTile
      key={service.id}
      service={service}
      health={statuses.get(service.id)}
      query={active ? deferred : ""}
      showAlternatives={showAlternatives}
      linkMode={
        showAlternatives
          ? linkMode === "auto"
            ? (session.data?.recommendedLinkMode ?? "primary")
            : linkMode
          : "primary"
      }
    />
  );
  const grid = (group: Service[], sortable = false) =>
    sorting && sortable ? (
      <SortGrid
        group={group}
        all={services}
        render={renderTile}
        onMove={(order) => update({ ...board, order })}
      />
    ) : (
      <ServiceGrid
        key={active ? JSON.stringify([selectedTag, deferred]) : "collection"}
        services={group}
        render={renderTile}
      />
    );
  return (
    <main
      id="main"
      className="page home-page"
      onClickCapture={visit}
      onAuxClickCapture={visit}
    >
      <section className="hero">
        <Welcome subtitle={data.settings.siteSubtitle} />
        <div className="hero-search">
          <div className="search-box">
            <Search size={21} aria-hidden="true" />
            <input
              ref={input}
              type="search"
              dir="auto"
              aria-label={t("search")}
              aria-describedby="search-keyboard-hint"
              title={t("searchKeyboardHint")}
              value={query}
              placeholder={t("searchPlaceholder")}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Escape") {
                  event.preventDefault();
                  setQuery("");
                } else if (
                  (query.trim() || selectedTag !== "all") &&
                  deferred === query &&
                  !event.ctrlKey &&
                  !event.metaKey &&
                  !event.altKey &&
                  !event.shiftKey &&
                  (event.key === "ArrowDown" || event.key === "Enter")
                ) {
                  const first = resultLinks()[0];
                  if (first) {
                    event.preventDefault();
                    if (event.key === "Enter") first.click();
                    else first.focus();
                  }
                }
              }}
            />
            {query ? (
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("clear")}
                onClick={() => {
                  setQuery("");
                  input.current?.focus();
                }}
              >
                <X size={18} />
              </Button>
            ) : (
              <kbd className="shortcut" dir="ltr">
                Ctrl K
              </kbd>
            )}
          </div>
          <div className="search-tools">
            {data.tags.length > 0 && (
              <div className="home-tag-filter">
                <span id="home-tag-label">{t("tags")}</span>
                <Select value={selectedTag} onValueChange={setTag}>
                  <SelectTrigger aria-labelledby="home-tag-label">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("allTags")}</SelectItem>
                    {data.tags.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        <bdi>{item.name}</bdi>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {showAlternatives && (
              <>
                <div className="home-tag-filter">
                  <span id="home-link-mode-label">{t("linkMode")}</span>
                  <Select
                    value={linkMode}
                    onValueChange={(value) => {
                      if (isLinkMode(value)) {
                        setLinkMode(value);
                        writeLinkMode(value);
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-labelledby="home-link-mode-label"
                      aria-describedby="home-link-mode-hint"
                      title={t("linkModeHint")}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="primary">
                        {t("linkModePrimary")}
                      </SelectItem>
                      {(session.data?.recommendedLinkMode ||
                        linkMode === "auto") && (
                        <SelectItem value="auto">
                          {t("linkAuto")} ·{" "}
                          {t(
                            session.data?.recommendedLinkMode === "lan"
                              ? "linkModeLan"
                              : session.data?.recommendedLinkMode === "wan"
                                ? "linkModeWan"
                                : "linkModePrimary",
                          )}
                        </SelectItem>
                      )}
                      <SelectItem value="lan">{t("linkModeLan")}</SelectItem>
                      <SelectItem value="wan">{t("linkModeWan")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <p id="home-link-mode-hint" className="sr-only">
                  {t("linkModeHint")}
                </p>
              </>
            )}
            <p
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="search-summary"
            >
              {active
                ? t("searchResults", { count: results.length })
                : t("totalServices", { count: services.length })}
            </p>
          </div>
          <p id="search-keyboard-hint" className="sr-only">
            {t("searchKeyboardHint")}
          </p>
        </div>
      </section>
      <BoardControls
        data={data}
        state={boards}
        save={(next) => {
          save(next);
          setTag("all");
          setQuery("");
          setSorting(false);
        }}
        sorting={sorting}
        sort={(value) => {
          setSorting(value);
          setQuery("");
          setTag("all");
        }}
      />
      {!active && !sorting && (
        <BoardWidgets
          services={services}
          statuses={statuses}
          board={board}
          grid={grid}
        />
      )}
      {hasAlternatives &&
        (session.isError || session.fetchStatus === "paused") && (
          <ErrorState
            error={session.error ?? new ApiError(0, "NETWORK_ERROR")}
            retry={() => {
              void refetchSession();
            }}
          />
        )}
      {data.services.length === 0 ? (
        <EmptyState title={t("emptyHome")} description={t("emptyHomeHint")}>
          <Button asChild>
            <Link to="/admin">{t("addService")}</Link>
          </Button>
        </EmptyState>
      ) : !services.length ? (
        <EmptyState title={t("noResults")} description={t("noResultsHint")}>
          <Button
            variant="outline"
            onClick={() => update({ ...board, categories: [], tag: "" })}
          >
            {t("clear")}
          </Button>
        </EmptyState>
      ) : active && results.length === 0 ? (
        <EmptyState title={t("noResults")} description={t("noResultsHint")}>
          <Button
            variant="outline"
            onClick={() => {
              setQuery("");
              setTag("all");
              input.current?.focus();
            }}
          >
            {t("clear")}
          </Button>
        </EmptyState>
      ) : (
        <div className="home-collections">
          {active && (
            <section
              ref={resultSection}
              className="collection collection-results"
              aria-label={t("searchResults", { count: results.length })}
              onKeyDown={(event) => {
                if (
                  event.nativeEvent.isComposing ||
                  event.ctrlKey ||
                  event.metaKey ||
                  event.altKey ||
                  event.shiftKey
                )
                  return;
                const links = resultLinks();
                const position = links.indexOf(
                  event.target as HTMLAnchorElement,
                );
                if (position < 0) return;
                if (event.key === "Escape") {
                  event.preventDefault();
                  input.current?.focus();
                } else if (
                  event.key === "ArrowUp" ||
                  event.key === "ArrowDown"
                ) {
                  event.preventDefault();
                  if (event.key === "ArrowUp" && position === 0)
                    input.current?.focus();
                  else if (
                    event.key === "ArrowDown" &&
                    position === links.length - 1
                  )
                    event.currentTarget
                      .querySelector<HTMLButtonElement>("[data-more-services]")
                      ?.click();
                  else
                    links[
                      position + (event.key === "ArrowUp" ? -1 : 1)
                    ]?.focus();
                }
              }}
            >
              <h2 className="sr-only">{t("search")}</h2>
              {grid(results)}
            </section>
          )}
          <CollectionGroups
            custom={
              boards.active !== 0 || !!board.categories.length || !!board.tag
            }
            key={`${boards.active}:${data.settings.accessMode}:${favorites.length > 0}:${groups.map((group) => group.id).join(",")}`}
            mode={data.settings.accessMode}
            favorites={
              board.widgets.includes("favorites") && !sorting ? favorites : []
            }
            groups={groups}
            visible={!active}
            grid={grid}
          />
        </div>
      )}
    </main>
  );
}
