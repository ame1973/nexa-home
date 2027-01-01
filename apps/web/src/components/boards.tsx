import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  ArrowUp,
  ArrowDown,
  GripVertical,
  SlidersHorizontal,
} from "lucide-react";
import { useI18n } from "@/app/preferences";
import {
  widgets,
  emptyBoard,
  moveService,
  type Boards,
  type Board,
} from "@/lib/boards";
import type { Bootstrap, Service, HealthStatus } from "@/lib/api/client";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";

type Controls = {
  state: Boards;
  save: (next: Boards) => void;
  data: Bootstrap;
  sorting: boolean;
  sort: (value: boolean) => void;
};
function BoardEditor({
  state,
  save,
  data,
}: {
  state: Boards;
  save: Controls["save"];
  data: Bootstrap;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(state);
  const { items, active } = draft;
  const board = items[active]!;
  const update = (change: Partial<Board>) =>
    setDraft({
      ...draft,
      items: items.map((b, i) => (i === active ? { ...b, ...change } : b)),
    });
  const [confirm, setConfirm] = useState(false);
  const toggle = <T extends string>(values: T[], value: T) =>
    values.includes(value)
      ? values.filter((v) => v !== value)
      : [...values, value];
  const invalid = items.some((b, i) => i > 0 && !b.name.trim());
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {items.map((item, i) => (
          <Button
            size="sm"
            key={i}
            variant={active === i ? "default" : "outline"}
            onClick={() => {
              setConfirm(false);
              setDraft({ ...draft, active: i });
            }}
          >
            <bdi className="max-w-36 truncate">{item.name || t("home")}</bdi>
          </Button>
        ))}
        <Button
          size="sm"
          variant="outline"
          disabled={items.length >= 8}
          onClick={() => {
            setConfirm(false);
            setDraft({
              active: items.length,
              items: [
                ...items,
                emptyBoard(t("dashboard") + " " + (items.length + 1)),
              ],
            });
          }}
        >
          + {t("add")}
        </Button>
      </div>
      <label>
        {t("name")}
        <Input
          value={board.name}
          placeholder={t("home")}
          maxLength={40}
          dir="auto"
          onChange={(e) => update({ name: e.target.value })}
        />
      </label>
      <fieldset>
        <legend className="font-medium">{t("categories")}</legend>
        <div className="grid max-h-36 gap-2 overflow-auto py-2">
          <label className="check-field">
            <input
              type="checkbox"
              checked={!board.categories.length}
              onChange={() => update({ categories: [] })}
            />{" "}
            {t("allCategories")}
          </label>
          {[...data.categories, { id: "other", name: t("other") }].map((c) => (
            <label className="check-field" key={c.id}>
              <input
                type="checkbox"
                checked={board.categories.includes(c.id)}
                onChange={() =>
                  update({ categories: toggle(board.categories, c.id) })
                }
              />{" "}
              <bdi>{c.name}</bdi>
            </label>
          ))}
        </div>
      </fieldset>
      {data.tags.length > 0 && (
        <label>
          {t("tags")}{" "}
          <select
            className="theme-native-select"
            value={board.tag}
            onChange={(e) => update({ tag: e.target.value })}
          >
            <option value="">{t("allTags")}</option>
            {data.tags.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-medium">{t("widgets")}</legend>
        {widgets.map((w) => (
          <label className="check-field" key={w}>
            <input
              type="checkbox"
              checked={board.widgets.includes(w)}
              onChange={() => update({ widgets: toggle(board.widgets, w) })}
            />{" "}
            {t(w)}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        {board.visits.length > 0 && (
          <Button variant="outline" onClick={() => update({ visits: [] })}>
            {t("clearVisits")}
          </Button>
        )}
        {board.order.length > 0 && (
          <Button variant="outline" onClick={() => update({ order: [] })}>
            {t("reset")}
          </Button>
        )}
        {active > 0 && (
          <Button
            variant="destructive"
            onClick={() => {
              if (!confirm) {
                setConfirm(true);
                return;
              }
              setDraft({
                active: 0,
                items: items.filter((_, i) => i !== active),
              });
              setConfirm(false);
            }}
          >
            {t("delete")}
            {confirm ? "?" : ""}
          </Button>
        )}
        <Button disabled={invalid} onClick={() => save(draft)}>
          {t("save")}
        </Button>
      </div>
    </>
  );
}

export function BoardControls({ state, save, data, sorting, sort }: Controls) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
      {state.items.length > 1 && (
        <nav aria-label={t("boards")} className="flex flex-wrap gap-2">
          {state.items.map((b, i) => (
            <Button
              key={i}
              variant={i === state.active ? "default" : "outline"}
              aria-pressed={i === state.active}
              size="sm"
              onClick={() => save({ ...state, active: i })}
            >
              <bdi className="max-w-48 truncate">{b.name || t("home")}</bdi>
            </Button>
          ))}
        </nav>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button size="sm" variant="ghost">
            <SlidersHorizontal />
            {t("boardEdit")}
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogTitle>{t("boards")}</DialogTitle>
          <DialogDescription>
            {t(
              data.settings.accessMode === "public"
                ? "boardLocal"
                : "boardPrivate",
            )}
          </DialogDescription>
          <BoardEditor
            state={state}
            data={data}
            save={(next) => {
              save(next);
              setOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>
      <Button
        variant={sorting ? "default" : "ghost"}
        size="sm"
        aria-pressed={sorting}
        onClick={() => sort(!sorting)}
      >
        <GripVertical />
        {t(sorting ? "close" : "sortTiles")}
      </Button>
    </div>
  );
}

function Clock() {
  const { locale } = useI18n();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);
  return (
    <time className="text-xl font-semibold tabular-nums">
      {now.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}
    </time>
  );
}

export function BoardWidgets({
  board,
  services,
  statuses,
  grid,
}: {
  board: Board;
  services: Service[];
  statuses: Map<string, HealthStatus>;
  grid: (services: Service[]) => ReactNode;
}) {
  const { t } = useI18n();
  const has = (w: Board["widgets"][number]) => board.widgets.includes(w);
  if (!board.widgets.some((w) => w !== "favorites")) return null;
  const byId = new Map(services.map((s) => [s.id, s]));
  const counts = { up: 0, down: 0, unknown: 0 };
  for (const s of services) {
    const check = statuses.get(s.id);
    if (check) counts[check.status]++;
  }
  return (
    <>
      {(has("clockWidget") || has("healthOverview")) && (
        <div className="glass mt-5 flex flex-wrap items-center justify-center gap-5 rounded-xl p-4">
          {has("clockWidget") && <Clock />}
          {has("healthOverview") && (
            <div
              className="flex flex-wrap gap-4 text-sm"
              role="group"
              aria-label={t("healthOverview")}
            >
              {(["up", "down", "unknown"] as const).map((k) => (
                <span key={k} className="health-status" data-status={k}>
                  <span className="health-dot" />
                  {t(
                    k === "up"
                      ? "healthUp"
                      : k === "down"
                        ? "healthDown"
                        : "healthUnknown",
                  )}{" "}
                  {counts[k]}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
      {(["recentVisits", "frequentVisits"] as const).map((key) => {
        if (!has(key)) return null;
        const rank =
          key === "recentVisits"
            ? board.visits
            : [...board.visits].sort((a, b) => b.count - a.count);
        const links = rank.flatMap((v) => byId.get(v.id) ?? []).slice(0, 5);
        return (
          <section key={key} className="collection mt-5">
            <h2 className="mb-3 font-semibold">{t(key)}</h2>
            {links.length ? grid(links) : <span>—</span>}
          </section>
        );
      })}
    </>
  );
}

export function SortGrid({
  group,
  all,
  onMove,
  render,
}: {
  group: Service[];
  all: Service[];
  onMove: (ids: string[]) => void;
  render: (s: Service) => ReactNode;
}) {
  const { t } = useI18n();
  const drag = useRef<string | null>(null);
  function move(from: string, to?: string) {
    if (!to) return;
    const order = moveService(all, group, from, to);
    if (order) onMove(order);
  }
  return (
    <div className="service-grid">
      {group.map((s, i) => (
        <div
          key={s.id}
          className="grid min-w-0 gap-1 rounded-xl border p-2"
          onDragOver={(e) => {
            if (drag.current) e.preventDefault();
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (drag.current) move(drag.current, s.id);
            drag.current = null;
          }}
        >
          <div
            className="flex items-center justify-between"
            draggable
            onDragStart={(e) => {
              drag.current = s.id;
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", s.id);
            }}
            onDragEnd={() => {
              drag.current = null;
            }}
          >
            <GripVertical className="cursor-grab" aria-hidden />
            {([-1, 1] as const).map((d) => (
              <Button
                key={d}
                disabled={!group[i + d]}
                variant="ghost"
                size="icon"
                onClick={() => move(s.id, group[i + d]?.id)}
                aria-label={t(d === -1 ? "moveUp" : "moveDown") + " " + s.name}
              >
                {d === -1 ? <ArrowUp /> : <ArrowDown />}
              </Button>
            ))}
          </div>
          {render(s)}
        </div>
      ))}
    </div>
  );
}
