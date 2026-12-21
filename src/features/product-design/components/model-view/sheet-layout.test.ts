import { describe, expect, it } from "vitest";

import { MODEL3D_VIEW as VIEW } from "@/constants/numbers";

import { canvasPxPerMm, fitPxPerMm, orderAreas, stepZoom } from "./sheet-layout";

// CF-03 (owner decision 2026-12-21): one scale for every sheet, a 2×2 grid or one row in the bag's unfolded order.

const bag = [{ code: "FRONT" }, { code: "BACK" }, { code: "LEFT" }, { code: "RIGHT" }] as const;
const { sheetGapPx: gap, sheetFramePx: frame } = VIEW;

describe("orderAreas", () => {
  it("lays the grid front and back above, the sides below; the row in the order the bag unfolds", () => {
    expect(orderAreas(bag, "grid").map((a) => a.code)).toEqual(["FRONT", "BACK", "LEFT", "RIGHT"]);
    expect(orderAreas(bag, "row").map((a) => a.code)).toEqual(["FRONT", "RIGHT", "BACK", "LEFT"]);
  });

  it("leaves a cup's single body as it is", () => {
    expect(orderAreas([{ code: "BODY" }] as const, "row").map((a) => a.code)).toEqual(["BODY"]);
  });
});

describe("fitPxPerMm", () => {
  const { sheetCaptionPx: caption } = VIEW;
  const face = { width: 200, height: 250 };
  const side = { width: 100, height: 250 };
  const grid = [face, face, side, side];
  const row = [face, side, face, side];

  it("one scale for all: in the grid the widest face fills a column, so a side shows half as wide", () => {
    const scale = fitPxPerMm({ width: 1000, height: 5000 }, grid, "grid");
    expect(scale).toBeCloseTo(((1000 - gap) / 2 - frame) / 200, 9);
    expect(100 * scale).toBeCloseTo((200 * scale) / 2, 9);
  });

  it("Vừa khung fits both ways: a short box makes the grid's two rows the limit", () => {
    const box = { width: 1000, height: 500 };
    const scale = fitPxPerMm(box, grid, "grid");
    expect(scale).toBeCloseTo((500 - gap - 2 * (frame + caption)) / 500, 9);
    expect(scale).toBeLessThan(fitPxPerMm(box, grid, "grid", "width"));
  });

  it("a row fits every face, gap and frame across; at the box's height it is taller and scrolls sideways", () => {
    const box = { width: 1000, height: 448 };
    const whole = fitPxPerMm(box, row, "row");
    expect(600 * whole + 3 * gap + 4 * frame).toBeCloseTo(1000, 9);
    const tall = fitPxPerMm(box, row, "row", "height");
    expect(250 * tall + frame + caption).toBeCloseTo(448, 9);
    expect(tall).toBeGreaterThan(whole);
  });

  it("a single sheet fills the box; nothing measured yet is no scale", () => {
    const box = { width: 500, height: 2000 };
    expect(fitPxPerMm(box, [{ width: 250, height: 100 }], "grid")).toBeCloseTo(
      (500 - frame) / 250,
      9,
    );
    expect(fitPxPerMm({ width: 0, height: 0 }, [face], "grid")).toBe(0);
  });
});

describe("zoom", () => {
  it("steps by the factor and stops at the limits", () => {
    expect(stepZoom(1, 1)).toBeCloseTo(VIEW.sheetZoomStep, 9);
    expect(stepZoom(VIEW.sheetZoomMax, 1)).toBe(VIEW.sheetZoomMax);
    expect(stepZoom(VIEW.sheetZoomMin, -1)).toBe(VIEW.sheetZoomMin);
  });

  it("draws at the screen's pixel density, capped on the long edge", () => {
    expect(canvasPxPerMm(2, 2, 100)).toBe(4);
    expect(canvasPxPerMm(100, 2, 1000)).toBe(VIEW.sheetMaxCanvasPx / 1000);
  });
});
