/**
 * Panel tab "Kho" xếp màn vận hành theo luồng hàng đi qua kho (spec 2026-11-22 §5.6):
 * Vận hành: nhận (03) → cất (05) → lấy (07) → kiểm thùng (08); Kiểm soát tồn: cất lại → di chuyển (11) → kiểm kê (20)
 * → tồn kho → thùng hàng; rồi tới nhóm Bản đồ.
 */
import { describe, expect, it } from "vitest";

import { WORKSPACE_PATHS } from "@/constants";

import { WORKSPACE_PAGES } from "./workspace-pages";

const pathsOf = (group: (typeof WORKSPACE_PAGES)[number]["group"]) =>
  WORKSPACE_PAGES.filter((page) => page.group === group).map((page) => page.path);

describe("WORKSPACE_PAGES — thứ tự theo luồng kho", () => {
  it("Vận hành: nhận → cất (gồm chuyến cất) → lấy → kiểm thùng", () => {
    expect(pathsOf("operations")).toEqual([
      WORKSPACE_PATHS.receiving,
      WORKSPACE_PATHS.putaway,
      WORKSPACE_PATHS.picking,
      WORKSPACE_PATHS.packing,
    ]);
  });

  it("Kiểm soát tồn: cất lại → di chuyển → kiểm kê → tồn kho → thùng hàng", () => {
    expect(pathsOf("stockControl")).toEqual([
      WORKSPACE_PATHS.putBacks,
      WORKSPACE_PATHS.moves,
      WORKSPACE_PATHS.cycleCounts,
      WORKSPACE_PATHS.stock,
      WORKSPACE_PATHS.cartons,
    ]);
  });

  it("Bản đồ: bản đồ kho trước, rồi các màn tra cứu theo vị trí", () => {
    expect(pathsOf("map")[0]).toBe("");
  });

  it("Vận hành → Kiểm soát tồn → Bản đồ", () => {
    const groups = WORKSPACE_PAGES.map((page) => page.group);
    expect(groups.lastIndexOf("operations")).toBeLessThan(groups.indexOf("stockControl"));
    expect(groups.lastIndexOf("stockControl")).toBeLessThan(groups.indexOf("map"));
  });
});
