import { it, expect } from "vitest";
import { fixtureServices } from "@/test/fixtures";
import {
  emptyBoard,
  boardKey,
  readBoards,
  saveBoards,
  boardServices,
  moveService,
  recordVisit,
} from "./boards";

it("orders only group members and scopes widgets and searches to the board", () => {
  const all = fixtureServices();
  const board = emptyBoard();
  const group = boardServices(all, {
    ...board,
    categories: [all[0]!.categoryId!],
  });
  expect(group.map((s) => s.name)).toEqual([
    "Synology Photos",
    "Home Assistant",
  ]);
  expect(moveService(all, group, all[1]!.id, all[0]!.id)).toBeNull();
  const order = moveService(all, group, group[0]!.id, group[1]!.id)!;
  expect(boardServices(all, { ...board, order })[0]).toBe(group[1]);
  expect(order[1]).toBe(all[1]!.id);
  expect(boardServices(all, { ...board, tag: "missing" })).toEqual([]);
  expect(boardServices(all, { ...board, categories: ["other"] })).toHaveLength(
    2,
  );
});
it("records visits only on opt-in and keeps private boards out of local storage", () => {
  const empty = emptyBoard();
  expect(recordVisit(empty, "test")).toBe(empty);
  const next = recordVisit({ ...empty, widgets: ["recentVisits"] }, "test");
  const state = { active: 1, items: [empty, recordVisit(next, "test")] };
  saveBoards(state);
  expect(readBoards(true)).toEqual(state);
  expect(readBoards(false).items).toEqual([empty]);
  expect(state.items[1]?.visits).toEqual([{ id: "test", count: 2 }]);
  localStorage.setItem(boardKey, "{");
  expect(readBoards(true).items).toEqual([empty]);
});
