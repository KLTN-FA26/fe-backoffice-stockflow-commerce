/**
 * One print area of a customer's design, flat: the product's outline filled with its stock's colour, the artwork, then the
 * two lines of the 2D template (kltn-docs 12 §4.2 step 4), the product and the print area.
 */
import { tracePath } from "../../model3d/grid-texture";

import type { Guide, PrintSurface } from "../../model3d/surface-types";

/** The colours a design's flat sheet is drawn with, read from the theme: a canvas cannot read CSS variables. */
export function readSheetColours() {
  const style = getComputedStyle(document.documentElement);
  const read = (token: string) => style.getPropertyValue(token).trim();
  const lines: Record<Guide["kind"], string> = {
    product: read("--ink-tertiary"),
    area: read("--danger"),
  };
  return { lines, seeThrough: read("--design-see-through") };
}

export function drawArtworkSheet(
  canvas: HTMLCanvasElement,
  surface: PrintSurface,
  {
    picture,
    paper,
    lines,
    pxPerMm,
    linePx,
  }: {
    picture: HTMLCanvasElement | undefined;
    /** The stock's colour, as CSS. */
    paper: string;
    lines: Readonly<Record<Guide["kind"], string>>;
    pxPerMm: number;
    /** Width of the two lines, in canvas pixels: the same on the screen at every zoom. */
    linePx: number;
  },
): void {
  const { width, height } = surface.flatBounds;
  canvas.width = Math.max(1, Math.round(width * pxPerMm));
  canvas.height = Math.max(1, Math.round(height * pxPerMm));
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(pxPerMm, 0, 0, pxPerMm, 0, 0);
  tracePath(ctx, surface.productOutline());
  ctx.fillStyle = paper;
  ctx.fill();
  if (picture && picture.width > 0) {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(picture, 0, 0, width, height);
  }
  ctx.lineWidth = linePx / pxPerMm;
  for (const { kind, path } of surface.guides()) {
    tracePath(ctx, path);
    ctx.strokeStyle = lines[kind];
    ctx.stroke();
  }
}
