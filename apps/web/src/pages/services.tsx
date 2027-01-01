import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowDown,
  ArrowUpRight,
  Folder,
  LayoutGrid,
  Search,
  Tags,
  FilterX,
  SlidersHorizontal,
  Info,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  MoreHorizontal,
  Plus,
  Star,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/app/preferences";
import {
  api,
  ApiError,
  invalidateConfiguration,
  queryClient,
  type Service,
} from "@/lib/api/client";
import { serviceInput } from "@/lib/forms";
import { categoryIds, finishCategoryMove, moveId } from "@/lib/ordering";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PageHeading,
  Pending,
} from "@/components/common";
import { ServiceIcon } from "@/components/service-tile";
import { BackupReminder } from "@/components/backup-reminder";

type BatchAction = "category" | "show" | "hide" | "addTag" | "removeTag";

type Move = {
  id: string;
  target: string | null;
  anchor?: string;
  focus?: string;
};
type PendingMove = {
  id: string;
  source: string | null;
  target: string | null;
  anchor?: string;
};
type PageFilter = Parameters<typeof api.servicePage>[0];

function servicePage(filters: PageFilter, page: number) {
  return {
    queryKey: ["admin", "services", filters, page],
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      api.servicePage({ ...filters, page, pageSize: 50 }, signal),
  };
}

export function ServicesPage() {
  const { t, locale } = useI18n();
  const [params] = useSearchParams();
  const categories = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: api.categories,
  });
  const tags = useQuery({ queryKey: ["admin", "tags"], queryFn: api.tags });
  const [query, setQuery] = useState("");
  const [deferred, setDeferred] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setDeferred(query), query ? 200 : 0);
    return () => window.clearTimeout(timer);
  }, [query]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [category, setCategory] = useState("all");
  const [tag, setTag] = useState("all");
  const [visibility, setVisibility] = useState("all");
  const [sort, setSort] = useState("manual");
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState<Service | null>(null);
  const [selected, setSelected] = useState<Map<string, string>>(
    () => new Map(),
  );
  const [batchAction, setBatchAction] = useState<BatchAction>("category");
  const [batchTarget, setBatchTarget] = useState("");
  const [confirmBatch, setConfirmBatch] = useState(false);
  const dragging = useRef<string | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [partial, setPartial] = useState<PendingMove | null>(null);
  const filters = useMemo<PageFilter>(
    () => ({
      q: deferred.trim() || undefined,
      category: category === "all" ? undefined : category,
      tag: tag === "all" ? undefined : tag,
      visibility:
        visibility === "visible" || visibility === "hidden"
          ? visibility
          : undefined,
      sort: sort === "asc" || sort === "desc" ? sort : "manual",
      locale,
    }),
    [category, deferred, locale, sort, tag, visibility],
  );
  const services = useQuery({
    ...servicePage(filters, page),
    enabled: query === deferred,
    placeholderData: keepPreviousData,
  });
  const total = services.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / 50));
  const currentPage = Math.min(page, pages);
  const shown = services.data?.items ?? [];
  if (services.data && !services.isPlaceholderData && page > pages)
    setPage(pages);
  useEffect(() => {
    if (
      query !== deferred ||
      !services.data ||
      services.isPlaceholderData ||
      services.isError ||
      page >= pages
    )
      return;
    const timer = window.setTimeout(() => {
      void queryClient.prefetchQuery(servicePage(filters, page + 1));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [
    query,
    deferred,
    page,
    pages,
    services.data,
    services.isPlaceholderData,
    services.isError,
    filters,
  ]);
  const toggle = useMutation({
    mutationFn: async ({
      id,
      field,
      value,
    }: {
      id: string;
      field: "isFavorite" | "isVisible";
      value: boolean;
    }) => {
      const current = await api.service(id);
      return api.saveService({ ...serviceInput(current), [field]: value }, id);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        predicate: ({ queryKey: [area, key] }) =>
          area === "bootstrap" ||
          area === "health" ||
          (area === "admin" &&
            (key === "services" ||
              key === "service" ||
              key === "health-overview" ||
              key === "backup")),
      });
      toast.success(t("serviceSaved"));
    },
  });
  const order = useMutation({
    mutationFn: async ({ id, target, anchor }: Move) => {
      const service = await api.service(id);
      if (!service) throw new ApiError(404, "NOT_FOUND");
      if (service.categoryId === target) {
        const ids = await api.serviceOrder(target);
        if (!ids.includes(id) || (anchor && !ids.includes(anchor)))
          throw new ApiError(409, "CONFLICT");
        await api.reorderServices(
          target,
          anchor
            ? moveId(ids, id, anchor)
            : [...ids.filter((item) => item !== id), id],
        );
      } else {
        await api.saveService(
          { ...serviceInput(service), categoryId: target },
          id,
        );
        try {
          await finishCategoryMove(id, service.categoryId, target, anchor);
        } catch {
          setPartial({ id, source: service.categoryId, target, anchor });
          throw new ApiError(409, "ORDER_PARTIAL");
        }
      }
    },
    onSuccess: () => {
      toast.success(t("orderSaved"));
    },
    onSettled: async (_, _error, move) => {
      await invalidateConfiguration();
      if (move.focus)
        requestAnimationFrame(() => {
          const button = document.getElementById(move.focus!);
          if (button instanceof HTMLButtonElement && !button.disabled)
            button.focus();
          else document.getElementById(`service-menu-${move.id}`)?.focus();
        });
    },
  });
  const retryOrder = useMutation({
    mutationFn: async () => {
      if (partial)
        await finishCategoryMove(
          partial.id,
          partial.source,
          partial.target,
          partial.anchor,
        );
    },
    onSuccess: async () => {
      setPartial(null);
      order.reset();
      await invalidateConfiguration();
      toast.success(t("orderSaved"));
    },
  });
  const busy =
    services.isPlaceholderData ||
    query !== deferred ||
    toggle.isPending ||
    order.isPending ||
    retryOrder.isPending ||
    partial !== null;
  const canOrder =
    !deferred.trim() &&
    sort === "manual" &&
    query.trim() === "" &&
    tag === "all" &&
    visibility === "all" &&
    !busy;
  const selectedOnPage = shown.filter((service) =>
    selected.has(service.id),
  ).length;
  const needsTarget =
    batchAction === "category" ||
    batchAction === "addTag" ||
    batchAction === "removeTag";
  const batchActions: Record<BatchAction, string> = {
    category: t("moveToCategory"),
    show: t("batchShow"),
    hide: t("batchHide"),
    addTag: t("batchAddTag"),
    removeTag: t("batchRemoveTag"),
  };
  const selectServices = (items: Service[], checked: boolean) => {
    setSelected((current) => {
      const next = new Map(current);
      for (const item of items) {
        if (checked) next.set(item.id, item.updatedAt);
        else next.delete(item.id);
      }
      return next;
    });
  };
  const changeFilter = (set: (value: string) => void, value: string) => {
    set(value);
    setPage(1);
  };
  const dashboard = params.get("view") !== "services";
  const filtered = !!(
    query.trim() ||
    filters.category ||
    filters.visibility ||
    filters.tag
  );
  const clearFilters = () => {
    setQuery("");
    setCategory("all");
    setTag("all");
    setVisibility("all");
    setSort("manual");
    setPage(1);
  };
  const retry = () => {
    void services.refetch();
    void categories.refetch();
    void tags.refetch();
  };
  if (services.isPending || categories.isPending || tags.isPending)
    return <Pending />;
  const readError = services.error ?? categories.error ?? tags.error;
  if (!services.data || !categories.data || !tags.data)
    return <ErrorState error={readError} retry={retry} />;
  const error = retryOrder.error ?? order.error ?? toggle.error;
  const drop = (event: DragEvent, target: string | null, anchor?: string) => {
    event.preventDefault();
    event.stopPropagation();
    const id = dragging.current;
    dragging.current = null;
    setDragOver(null);
    setIsDragging(false);
    if (canOrder && id && id !== anchor) order.mutate({ id, target, anchor });
  };
  const allowDrop = (event: DragEvent, id: string) => {
    if (canOrder && dragging.current) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      setDragOver(id);
    }
  };
  return (
    <>
      <PageHeading
        title={t(dashboard ? "dashboard" : "services")}
        description={t(dashboard ? "dashboardIntro" : "servicesIntro")}
      >
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link to="/admin/services/import">
              <Upload size={18} aria-hidden="true" />
              {t("serviceImportTitle")}
            </Link>
          </Button>
          <Button asChild>
            <Link id="add-service" to="/admin/services/new">
              <Plus size={18} aria-hidden="true" />
              {t("addService")}
            </Link>
          </Button>
        </div>
      </PageHeading>
      {dashboard && (
        <>
          <div className="dashboard-stats">
            {[
              {
                to: "/admin?view=services",
                Icon: LayoutGrid,
                label: filtered ? t("filteredServices") : t("services"),
                count: total,
              },
              {
                to: "/admin/categories",
                Icon: Folder,
                label: t("categories"),
                count: categories.data.length,
              },
              {
                to: "/admin/tags",
                Icon: Tags,
                label: t("tags"),
                count: tags.data.length,
              },
            ].map(({ to, Icon, label, count }) => (
              <Link key={to} to={to}>
                <span className="stat-icon">
                  <Icon size={22} aria-hidden="true" />
                </span>
                <span>{label}</span>{" "}
                <strong>{count.toLocaleString(locale)}</strong>
                <ArrowUpRight
                  size={17}
                  aria-hidden="true"
                  className="rtl:-scale-x-100"
                />
              </Link>
            ))}
          </div>
          <BackupReminder link />
        </>
      )}
      {readError && <ErrorState error={readError} retry={retry} />}
      {error && <ErrorState error={error} />}
      {partial && (
        <div className="notice mb-5" role="status">
          <p>{t("orderPartial")}</p>
          <Button
            className="mt-3"
            disabled={retryOrder.isPending}
            onClick={() => retryOrder.mutate()}
          >
            {retryOrder.isPending ? t("saving") : t("retryOrder")}
          </Button>
        </div>
      )}
      <div className="service-controls" data-expanded={filtersOpen}>
        <div className="table-tools service-filters">
          <div className="admin-search">
            <Search size={17} aria-hidden="true" />
            <Input
              type="search"
              aria-label={t("search")}
              placeholder={t("searchPlaceholder")}
              maxLength={100}
              value={query}
              onChange={(event) => changeFilter(setQuery, event.target.value)}
            />
          </div>
          <Button
            className="filter-toggle"
            variant="outline"
            aria-expanded={filtersOpen}
            aria-controls="service-options"
            onClick={() => setFiltersOpen(!filtersOpen)}
            title={t("serviceFilters")}
            aria-label={t("serviceFilters")}
          >
            <SlidersHorizontal size={18} aria-hidden="true" />
          </Button>
          <div id="service-options">
            <Select
              value={category}
              onValueChange={(value) => changeFilter(setCategory, value)}
            >
              <SelectTrigger aria-label={t("category")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("allCategories")}</SelectItem>
                <SelectItem value="none">{t("uncategorized")}</SelectItem>
                {categories.data.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={tag}
              onValueChange={(value) => changeFilter(setTag, value)}
            >
              <SelectTrigger aria-label={t("tags")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("allTags")}</SelectItem>
                {tags.data.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={visibility}
              onValueChange={(value) => changeFilter(setVisibility, value)}
            >
              <SelectTrigger aria-label={t("visible")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("allVisibility")}</SelectItem>
                <SelectItem value="visible">{t("visible")}</SelectItem>
                <SelectItem value="hidden">{t("hidden")}</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={sort}
              onValueChange={(value) => changeFilter(setSort, value)}
            >
              <SelectTrigger aria-label={t("sort")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="manual">{t("manualOrder")}</SelectItem>
                <SelectItem value="asc">{t("nameAscending")}</SelectItem>
                <SelectItem value="desc">{t("nameDescending")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="service-results">
          <p role="status" aria-live="polite">
            {t("totalServices", { count: total })}
          </p>
          {(filtered || sort !== "manual") && (
            <Button variant="ghost" onClick={clearFilters}>
              <FilterX size={16} aria-hidden="true" />
              {t("clearFilters")}
            </Button>
          )}
          <p className="field-hint">
            <Info size={15} aria-hidden="true" />
            {t("orderHint")}
          </p>
        </div>
      </div>
      {selected.size > 0 && (
        <div
          className="table-tools batch-actions"
          role="group"
          aria-label={t("batchAction")}
        >
          <span role="status">
            {t("batchSelected", { count: selected.size })}
          </span>
          <Select
            value={batchAction}
            onValueChange={(value) => {
              setBatchAction(value as BatchAction);
              setBatchTarget("");
            }}
          >
            <SelectTrigger aria-label={t("batchAction")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(batchActions) as BatchAction[]).map((action) => (
                <SelectItem key={action} value={action}>
                  {batchActions[action]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {needsTarget && (
            <Select value={batchTarget} onValueChange={setBatchTarget}>
              <SelectTrigger aria-label={t("batchTarget")}>
                <SelectValue placeholder={t("batchTarget")} />
              </SelectTrigger>
              <SelectContent>
                {batchAction === "category" && (
                  <SelectItem value="none">{t("uncategorized")}</SelectItem>
                )}
                {(batchAction === "category" ? categories.data : tags.data).map(
                  (item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          )}
          <Button
            disabled={busy || (needsTarget && !batchTarget)}
            onClick={() => setConfirmBatch(true)}
          >
            {t("batchApply")}
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => setSelected(new Map())}
          >
            {t("clear")}
          </Button>
        </div>
      )}
      {isDragging && (
        <div
          className="drop-scopes"
          role="region"
          aria-label={t("moveToCategory")}
        >
          {[
            ...categories.data.map((item) => ({
              id: item.id,
              name: item.name,
            })),
            { id: null, name: t("uncategorized") },
          ].map((item) => (
            <div
              key={item.id ?? "none"}
              className={`notice ${dragOver === `scope-${item.id}` ? "drag-over" : ""}`}
              onDragOver={(event) => allowDrop(event, `scope-${item.id}`)}
              onDrop={(event) => drop(event, item.id)}
            >
              {t("moveToCategory")}: {item.name}
            </div>
          ))}
        </div>
      )}
      {total === 0 &&
      !filters.q &&
      !filters.category &&
      !filters.visibility &&
      !filters.tag ? (
        <EmptyState title={t("emptyHome")} description={t("emptyHomeHint")}>
          <Button asChild>
            <Link to="/admin/services/new">{t("addService")}</Link>
          </Button>
        </EmptyState>
      ) : total === 0 ? (
        <EmptyState title={t("noResults")} description={t("noResultsHint")}>
          <Button variant="outline" onClick={clearFilters}>
            {t("clear")}
          </Button>
        </EmptyState>
      ) : (
        <>
          <div className="table-frame">
            <Table className="service-table" aria-label={t("services")}>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">
                    <label className="inline-flex min-h-11 min-w-11 items-center justify-center">
                      <Checkbox
                        aria-label={t("batchSelectPage")}
                        checked={
                          selectedOnPage === shown.length
                            ? true
                            : selectedOnPage > 0
                              ? "indeterminate"
                              : false
                        }
                        disabled={busy}
                        onCheckedChange={(value) =>
                          selectServices(shown, value === true)
                        }
                      />
                    </label>
                  </TableHead>
                  <TableHead scope="col">{t("name")}</TableHead>
                  <TableHead scope="col" className="desktop-column">
                    {t("category")}
                  </TableHead>
                  <TableHead
                    scope="col"
                    className="desktop-column"
                    data-column="host"
                  >
                    {t("urlHost")}
                  </TableHead>
                  <TableHead scope="col" className="desktop-column">
                    {t("favorite")}
                  </TableHead>
                  <TableHead scope="col" className="desktop-column">
                    {t("visible")}
                  </TableHead>
                  <TableHead scope="col" className="text-end">
                    {t("actions")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((service) => {
                  const scope = categoryIds(shown, service.categoryId);
                  if (
                    service.categoryId === shown[0]?.categoryId &&
                    services.data?.previousId
                  )
                    scope.unshift(services.data.previousId);
                  if (
                    service.categoryId === shown.at(-1)?.categoryId &&
                    services.data?.nextId
                  )
                    scope.push(services.data.nextId);
                  const index = scope.indexOf(service.id);
                  const categoryName =
                    categories.data?.find(
                      (item) => item.id === service.categoryId,
                    )?.name ?? t("uncategorized");
                  const primary =
                    service.links.find((link) => link.label === "primary")
                      ?.url ?? "";
                  let host = "";
                  try {
                    host = new URL(primary).host;
                  } catch {
                    /* Invalid legacy links are not made navigable here. */
                  }
                  const move = (direction: -1 | 1, fromMenu = false) => {
                    const anchor = scope[index + direction];
                    if (anchor)
                      order.mutate({
                        id: service.id,
                        target: service.categoryId,
                        anchor,
                        focus: fromMenu
                          ? `service-menu-${service.id}`
                          : `move-${direction}-${service.id}`,
                      });
                  };
                  const setFlag = (
                    field: "isFavorite" | "isVisible",
                    value: boolean,
                  ) => toggle.mutate({ id: service.id, field, value });
                  return (
                    <TableRow
                      key={service.id}
                      data-selected={selected.has(service.id)}
                      className={dragOver === service.id ? "drag-over" : ""}
                      onDragOver={(event) => allowDrop(event, service.id)}
                      onDrop={(event) =>
                        drop(event, service.categoryId, service.id)
                      }
                    >
                      <TableCell>
                        <label className="inline-flex min-h-11 min-w-11 items-center justify-center">
                          <Checkbox
                            aria-label={t("batchSelectService", {
                              name: service.name,
                            })}
                            checked={selected.has(service.id)}
                            disabled={busy}
                            onCheckedChange={(value) =>
                              selectServices([service], value === true)
                            }
                          />
                        </label>
                      </TableCell>
                      <TableCell>
                        <div className="table-name">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="drag-handle"
                            aria-label={`${t("dragToReorder")}: ${service.name}`}
                            draggable={canOrder}
                            disabled={!canOrder}
                            onDragStart={(event) => {
                              dragging.current = service.id;
                              event.dataTransfer.setData(
                                "text/plain",
                                service.id,
                              );
                              event.dataTransfer.effectAllowed = "move";
                              setIsDragging(true);
                            }}
                            onDragEnd={() => {
                              dragging.current = null;
                              setDragOver(null);
                              setIsDragging(false);
                            }}
                          >
                            <GripVertical size={17} />
                          </Button>
                          <ServiceIcon service={service} />
                          <div>
                            <Link
                              to={`/admin/services/${service.id}`}
                              title={service.name}
                            >
                              {service.name}
                            </Link>
                            <span className="mobile-meta">
                              {categoryName}
                              {service.isFavorite ? ` / ${t("favorite")}` : ""}
                              {service.isVisible ? "" : ` / ${t("hidden")}`}
                            </span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="desktop-column">
                        <span
                          className="category-chip block max-w-28 truncate"
                          title={categoryName}
                        >
                          {categoryName}
                        </span>
                      </TableCell>
                      <TableCell className="desktop-column" data-column="host">
                        <span
                          className="block max-w-40 truncate"
                          dir="ltr"
                          title={host}
                        >
                          {host}
                        </span>
                      </TableCell>
                      <TableCell className="desktop-column">
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={busy}
                          aria-label={`${t("favorite")}: ${service.name}`}
                          aria-pressed={service.isFavorite}
                          onClick={() =>
                            setFlag("isFavorite", !service.isFavorite)
                          }
                        >
                          <Star
                            size={18}
                            aria-hidden="true"
                            className={service.isFavorite ? "text-primary" : ""}
                            fill={service.isFavorite ? "currentColor" : "none"}
                          />
                        </Button>
                      </TableCell>
                      <TableCell className="desktop-column">
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={busy}
                          aria-label={`${t("visible")}: ${service.name}`}
                          aria-pressed={service.isVisible}
                          onClick={() =>
                            setFlag("isVisible", !service.isVisible)
                          }
                        >
                          {service.isVisible ? (
                            <Eye size={18} />
                          ) : (
                            <EyeOff size={18} />
                          )}
                        </Button>
                      </TableCell>
                      <TableCell>
                        <div className="table-actions">
                          <Button
                            id={`move--1-${service.id}`}
                            variant="ghost"
                            size="icon"
                            aria-label={`${t("moveUp")}: ${service.name}`}
                            disabled={!canOrder || index <= 0}
                            onClick={() => move(-1)}
                          >
                            <ArrowUp size={17} />
                          </Button>
                          <Button
                            id={`move-1-${service.id}`}
                            variant="ghost"
                            size="icon"
                            aria-label={`${t("moveDown")}: ${service.name}`}
                            disabled={!canOrder || index === scope.length - 1}
                            onClick={() => move(1)}
                          >
                            <ArrowDown size={17} />
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                id={`service-menu-${service.id}`}
                                variant="ghost"
                                size="icon"
                                disabled={busy}
                                aria-label={`${t("actions")}: ${service.name}`}
                              >
                                <MoreHorizontal size={19} />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem asChild>
                                <Link to={`/admin/services/${service.id}`}>
                                  {t("edit")}
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem asChild>
                                <Link
                                  to={`/admin/services/${service.id}/duplicate`}
                                >
                                  {t("duplicateService")}
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuCheckboxItem
                                checked={service.isFavorite}
                                onCheckedChange={(value) =>
                                  setFlag("isFavorite", value)
                                }
                              >
                                {t("favorite")}
                              </DropdownMenuCheckboxItem>
                              <DropdownMenuCheckboxItem
                                checked={service.isVisible}
                                onCheckedChange={(value) =>
                                  setFlag("isVisible", value)
                                }
                              >
                                {t("visible")}
                              </DropdownMenuCheckboxItem>
                              <DropdownMenuItem
                                className="compact-reorder"
                                disabled={!canOrder || index <= 0}
                                onSelect={() => move(-1, true)}
                              >
                                <ArrowUp aria-hidden="true" />
                                {t("moveUp")}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="compact-reorder"
                                disabled={
                                  !canOrder || index === scope.length - 1
                                }
                                onSelect={() => move(1, true)}
                              >
                                <ArrowDown aria-hidden="true" />
                                {t("moveDown")}
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onSelect={() => setDeleting(service)}
                              >
                                {t("delete")}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <div className="pagination">
            <Button
              variant="outline"
              disabled={services.isPlaceholderData || currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
            >
              {t("previous")}
            </Button>
            <span className="muted">
              {t("page", { page: currentPage, total: pages })}
            </span>
            <Button
              variant="outline"
              disabled={services.isPlaceholderData || currentPage >= pages}
              onClick={() => setPage(currentPage + 1)}
            >
              {t("next")}
            </Button>
          </div>
        </>
      )}
      <ConfirmDialog
        open={confirmBatch}
        onOpenChange={setConfirmBatch}
        title={t("batchConfirmTitle")}
        description={`${t("batchConfirmDescription", { count: selected.size })} ${t("batchAction")}: ${batchActions[batchAction]}.${needsTarget ? ` ${t("batchTarget")}: ${batchTarget === "none" ? t("uncategorized") : ((batchAction === "category" ? categories.data : tags.data).find((item) => item.id === batchTarget)?.name ?? "")}.` : ""}`}
        action={t("batchApply")}
        onConfirm={async () => {
          await api.batchServices({
            items: Array.from(selected, ([id, updatedAt]) => ({
              id,
              updatedAt,
            })),
            action: batchAction,
            targetId:
              needsTarget && batchTarget !== "none" ? batchTarget : null,
          });
          setSelected(new Map());
          await invalidateConfiguration();
          toast.success(t("batchDone"));
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={t("deleteServiceTitle")}
        description={`${deleting?.name ?? ""}. ${t("deleteServiceDescription")}`}
        focusAfter="add-service"
        onConfirm={async () => {
          if (!deleting) return;
          await api.deleteService(deleting.id);
          await invalidateConfiguration();
          toast.success(t("serviceDeleted"));
        }}
      />
    </>
  );
}
