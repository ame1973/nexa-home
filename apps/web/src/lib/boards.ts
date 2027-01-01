import type { Service } from "./api/client";

export const widgets = [
  "favorites",
  "clockWidget",
  "healthOverview",
  "recentVisits",
  "frequentVisits",
] as const;
type Widget = (typeof widgets)[number];
export type Board = {
  name: string;
  categories: string[];
  tag: string;
  order: string[];
  widgets: Widget[];
  visits: { id: string; count: number }[];
};
export type Boards = { active: number; items: Board[] };
export const boardKey = "nexa.boards.v1";
export function emptyBoard(name = ""): Board {
  return {
    name,
    categories: [],
    tag: "",
    order: [],
    widgets: ["favorites"],
    visits: [],
  };
}
export function readBoards(isPublic: boolean): Boards {
  const defaults = { active: 0, items: [emptyBoard()] };
  if (!isPublic) return defaults;
  try {
    const raw = localStorage.getItem(boardKey);
    if (!raw || raw.length > 4000000) return defaults;
    const { active, items } = JSON.parse(raw) as Boards;
    if (
      !Array.isArray(items) ||
      !items.length ||
      items.length > 8 ||
      !Number.isInteger(active) ||
      !items[active]
    )
      return defaults;
    const id = (v: string) =>
      typeof v === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(v);
    return {
      active,
      items: items.map((b) => ({
        name: typeof b.name === "string" ? b.name.slice(0, 40) : "",
        categories: b.categories.filter(id).slice(0, 5001),
        tag: id(b.tag) ? b.tag : "",
        order: b.order.filter(id).slice(0, 5000),
        widgets: widgets.filter((k) => b.widgets.includes(k)),
        visits: b.visits
          .filter(
            (v) => id(v.id) && Number.isSafeInteger(v.count) && v.count > 0,
          )
          .slice(0, 100)
          .map(({ id, count }) => ({ id, count })),
      })),
    };
  } catch {
    return defaults;
  }
}
export function saveBoards(state: Boards) {
  try {
    localStorage.setItem(boardKey, JSON.stringify(state));
  } catch {
    /* In-memory controls remain available. */
  }
}

export function boardServices(services: Service[], board: Board) {
  const selected = new Set(board.categories);
  const visible =
    selected.size || board.tag
      ? services.filter(
          (s) =>
            (!selected.size || selected.has(s.categoryId ?? "other")) &&
            (!board.tag || s.tagIds.includes(board.tag)),
        )
      : services;
  if (!board.order.length) return visible;
  const positions = new Map(board.order.map((id, i) => [id, i]));
  return [...visible].sort(
    (a, b) =>
      (positions.get(a.id) ?? Infinity) - (positions.get(b.id) ?? Infinity),
  );
}

export function moveService(
  all: Service[],
  group: Service[],
  from: string,
  to: string,
) {
  const ids = group.map((s) => s.id);
  const a = ids.indexOf(from),
    b = ids.indexOf(to);
  if (a < 0 || b < 0 || a === b) return null;
  const slots = new Set(ids);
  ids.splice(a, 1);
  ids.splice(b, 0, from);
  let i = 0;
  return all.map((s) => (slots.has(s.id) ? ids[i++]! : s.id));
}
export function recordVisit(board: Board, id: string) {
  if (
    !board.widgets.includes("recentVisits") &&
    !board.widgets.includes("frequentVisits")
  )
    return board;
  const count = board.visits.find((v) => v.id === id)?.count ?? 0;
  return {
    ...board,
    visits: [
      { id, count: Math.min(count + 1, 1e9) },
      ...board.visits.filter((v) => v.id !== id),
    ].slice(0, 100),
  };
}
