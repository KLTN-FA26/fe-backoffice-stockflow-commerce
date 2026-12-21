"use client";

import { useEffect, useRef } from "react";

import { MODEL3D_VIEW_LABELS as LABELS } from "@/constants/labels-model3d";
import { MODEL3D_VIEW as VIEW } from "@/constants/numbers";

import { readGridColors } from "../../model3d/grid-colors";
import { cellPrefixOf, drawGridTexture } from "../../model3d/grid-texture";
import { canvasPxPerMm } from "./sheet-layout";

import type { PrintSurface } from "../../model3d/surface-types";

/**
 * One print area flat, with the same numbered grid as on the model, drawn at the shared scale `cssPxPerMm` (CF-03) and
 * again at each zoom, so it stays sharp. The frame is a padded box around the canvas, not the canvas's own edge.
 */
export function SheetCanvas({
  name,
  caption,
  surface,
  seamAtMm,
  cssPxPerMm,
  stamp,
  fill = false,
}: {
  name: string;
  caption: string;
  surface: PrintSurface;
  seamAtMm: number | null;
  cssPxPerMm: number;
  stamp: string;
  /** Takes its grid cell's width instead of the canvas's. */
  fill?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { width, height } = surface.flatBounds;
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null || !(cssPxPerMm > 0)) return;
    const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
    drawGridTexture(canvas, surface, {
      pxPerMm: canvasPxPerMm(cssPxPerMm, dpr, Math.max(width, height)),
      colors: readGridColors(),
      seamAtMm,
      cellPrefix: cellPrefixOf(surface.code),
    });
  }, [surface, seamAtMm, stamp, cssPxPerMm, width, height]);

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
          aria-label={LABELS.sheetLabel(name)}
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
