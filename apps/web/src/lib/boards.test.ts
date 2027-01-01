import { it, expect } from "vitest";
import { fixtureServices } from "@/test/fixtures";
import {
  emptyBoard,
  boardServices,
} from "./boards";

it("scopes widgets and searches to the board", () => {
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
  expect(boardServices(all, { ...board, tag: "missing" })).toEqual([]);
  expect(boardServices(all, { ...board, categories: ["other"] })).toHaveLength(
    2,
  );
});
