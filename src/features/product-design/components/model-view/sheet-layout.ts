/**
 * How the flat sheets are laid out and how big they are drawn (CF-03, owner decision 2026-12-21). Every sheet shares
 * one scale (mm → CSS px), so a bag's side shows half as wide as its front, as it is. A bag's faces go either in a 2×2
 * grid (front and back above, the sides below) or in one row in the order the bag unfolds - Trước, Hông phải, Sau,
 * Hông trái: going round from the front towards +X, as the 3D view turns - scrolled sideways. A box's six go in a 3×2
 * grid, each column a pair of opposite faces, or in a row that follows its card: back, lid, front, base, the two sides.
 * Pure: no DOM.
 */
import { MODEL3D_VIEW as VIEW } from "@/constants/numbers";

import { isPanel } from "../../model3d/measure-types";

import type { PrintAreaCode } from "../../model3d/model-types";

export type SheetLayout = "grid" | "row";

const BAG_ORDER: Record<SheetLayout, readonly PrintAreaCode[]> = {
  grid: ["FRONT", "BACK", "LEFT", "RIGHT"],
  row: ["FRONT", "RIGHT", "BACK", "LEFT"],
};
const BOX_ORDER: Record<SheetLayout, readonly PrintAreaCode[]> = {
  grid: ["TOP", "FRONT", "RIGHT", "BOTTOM", "BACK", "LEFT"],
  row: ["BACK", "TOP", "FRONT", "BOTTOM", "LEFT", "RIGHT"],
};

/** The areas in the layout's order; a code it does not name keeps its place after the named ones. */
export function orderAreas<T extends { code: PrintAreaCode }>(
  areas: readonly T[],
  layout: SheetLayout,
): T[] {
  const order = (areas.some(({ code }) => isPanel(code)) ? BOX_ORDER : BAG_ORDER)[layout];
  const rank = (code: PrintAreaCode) => {
    const at = order.indexOf(code);
    return at < 0 ? order.length : at;
  };
  return [...areas].sort((a, b) => rank(a.code) - rank(b.code));
}

/** How many sheets a row of the grid holds: a box's six stand three across, a bag's four two across. */
export const gridColumns = (count: number) => (count > 4 ? 3 : 2);

/** A sheet's size flat (mm), in the layout's order. */
export type SheetSize = { width: number; height: number };

/** The box the sheets are shown in (CSS px), measured. */
export type ViewBox = { width: number; height: number };

/**
 * The scale (CSS px per mm) at which the sheets fit `box`: across (`fit: "width"`), down (`"height"`), or both
 * (`"both"`, the smaller). Each sheet takes its frame and its caption besides its own size. One sheet fills the box; a
 * grid's columns are each as wide as its widest sheet, its rows as tall as their tallest; a row lays every sheet side by
 * side.
 */
export function fitPxPerMm(
  box: ViewBox,
  sizes: readonly SheetSize[],
  layout: SheetLayout,
  fit: "width" | "height" | "both" = "both",
): number {
  const { sheetGapPx: gap, sheetFramePx: frame, sheetCaptionPx: caption } = VIEW;
  if (box.width <= 0 || box.height <= 0 || sizes.length === 0) return 0;
  const room = (px: number, mm: number) => (mm > 0 ? Math.max(px, 0) / mm : 0);
  const widths = sizes.map((s) => s.width);
  const heights = sizes.map((s) => s.height);
  let across: number;
  let down: number;
  if (sizes.length === 1) {
    across = room(box.width - frame, widths[0] ?? 0);
    down = room(box.height - frame - caption, heights[0] ?? 0);
  } else if (layout === "grid") {
    const columns = gridColumns(sizes.length);
    across = room((box.width - gap * (columns - 1)) / columns - frame, Math.max(...widths));
    const rows = Array.from({ length: Math.ceil(heights.length / columns) }, (_, row) =>
      heights.slice(row * columns, (row + 1) * columns),
    );
    const tall = rows.reduce((sum, row) => sum + Math.max(...row), 0);
    down = room(box.height - gap * (rows.length - 1) - (frame + caption) * rows.length, tall);
  } else {
    const total = widths.reduce((sum, mm) => sum + mm, 0);
    across = room(box.width - gap * (sizes.length - 1) - frame * sizes.length, total);
    down = room(box.height - frame - caption, Math.max(...heights));
  }
  if (fit === "width") return across;
  if (fit === "height") return down;
  return Math.min(across, down);
}

/** One press of + (`direction` 1) or − (−1), kept within the limits of the zoom (1 = the layout's own scale). */
export const stepZoom = (zoom: number, direction: 1 | -1) =>
  Math.min(VIEW.sheetZoomMax, Math.max(VIEW.sheetZoomMin, zoom * VIEW.sheetZoomStep ** direction));

/** Pixels a canvas is drawn at for `cssPxPerMm`: sharp on the screen, its long edge never past the limit. */
export function canvasPxPerMm(cssPxPerMm: number, dpr: number, longEdgeMm: number): number {
  return Math.min(cssPxPerMm * Math.max(dpr, 1), VIEW.sheetMaxCanvasPx / longEdgeMm);
}
