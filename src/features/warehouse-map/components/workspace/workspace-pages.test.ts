/**
 * Panel tab "Kho" xếp màn vận hành theo luồng hàng đi qua kho (spec 2026-11-22 §5.6):
 * nhận (03) → cất (05) → lấy (07) → kiểm thùng (08) → cất lại → di chuyển (11) → kiểm kê (20), rồi tới nhóm Bản đồ.
 */
import { describe, expect, it } from "vitest";

import { WORKSPACE_PATHS } from "@/constants";

import { WORKSPACE_PAGES } from "./workspace-pages";

const pathsOf = (group: "operations" | "map") =>
  WORKSPACE_PAGES.filter((page) => page.group === group).map((page) => page.path);

describe("WORKSPACE_PAGES — thứ tự theo luồng kho", () => {
  it("Vận hành: nhận → cất (gồm chuyến cất) → lấy → kiểm thùng → cất lại → di chuyển → kiểm kê → tồn kho → thùng hàng", () => {
    expect(pathsOf("operations")).toEqual([
      WORKSPACE_PATHS.receiving,
      WORKSPACE_PATHS.putaway,
      WORKSPACE_PATHS.picking,
      WORKSPACE_PATHS.packing,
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

  it("nhóm Vận hành đứng trước nhóm Bản đồ", () => {
    const groups = WORKSPACE_PAGES.map((page) => page.group);
    expect(groups.lastIndexOf("operations")).toBeLessThan(groups.indexOf("map"));
  });
});
