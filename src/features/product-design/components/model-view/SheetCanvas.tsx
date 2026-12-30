"use client";

import { useEffect, useEffectEvent, useRef } from "react";

import { MODEL3D_VIEW as VIEW } from "@/constants/numbers";

import { canvasPxPerMm } from "./sheet-layout";

import type { PrintSurface } from "../../model3d/surface-types";

/** Paints a surface on `canvas` at `pxPerMm` (and sizes it); `dpr` is the screen's pixels per CSS pixel. */
export type SheetPainter = (canvas: HTMLCanvasElement, pxPerMm: number, dpr: number) => void;

/**
 * One print area flat, drawn at the shared scale `cssPxPerMm` (CF-03) and again at each zoom, so it stays sharp. The
 * frame is a padded box around the canvas, not the canvas's own edge. `paint` runs again when the surface, the scale or
 * `repaintOn` (the theme, the picture, the stock's colour…) changes.
 */
export function SheetCanvas({
  label,
  caption,
  surface,
  cssPxPerMm,
  paint,
  repaintOn,
  fill = false,
}: {
  /** What the sheet is, for a person who does not see it. */
  label: string;
  caption: string;
  surface: PrintSurface;
  cssPxPerMm: number;
  paint: SheetPainter;
  repaintOn: unknown;
  /** Takes its grid cell's width instead of the canvas's. */
  fill?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { width, height } = surface.flatBounds;
  const onPaint = useEffectEvent(paint);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null || !(cssPxPerMm > 0)) return;
    const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
    onPaint(canvas, canvasPxPerMm(cssPxPerMm, dpr, Math.max(width, height)), dpr);
  }, [surface, repaintOn, cssPxPerMm, width, height]);

  return (
    // As wide as its framed canvas (`fill`: as its grid cell, the frame centred): the caption wraps under it instead of
    // widening the box the scale was fitted to.
    <figure
      className="shrink-0 space-y-2"
      style={fill ? undefined : { width: width * cssPxPerMm + VIEW.sheetFramePx }}
    >
      <div className="border-border-default bg-bg-surface mx-auto w-fit rounded-[var(--r-md)] border p-4">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={label}
          className="block"
          style={{ width: width * cssPxPerMm, height: height * cssPxPerMm }}
        />
      </div>
      <figcaption className="text-ink-secondary text-center text-xs tabular-nums">
        {caption}
      </figcaption>
    </figure>
  );
}
