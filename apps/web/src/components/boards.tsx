import { useEffect, useState } from "react";
import {
  SlidersHorizontal,
} from "lucide-react";
import { useI18n } from "@/app/preferences";
import {
  widgets,
  emptyBoard,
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

export function BoardControls({ state, save, data }: Controls) {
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
}: {
  board: Board;
  services: Service[];
  statuses: Map<string, HealthStatus>;
}) {
  const { t } = useI18n();
  const has = (w: Board["widgets"][number]) => board.widgets.includes(w);
  if (!board.widgets.some((w) => w !== "favorites")) return null;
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
    </>
  );
}
