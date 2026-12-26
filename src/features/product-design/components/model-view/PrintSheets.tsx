"use client";

import { useMemo } from "react";

import { MODEL3D_VIEW_LABELS as LABELS } from "@/constants/labels-model3d";
import { MODEL3D_VIEW as VIEW } from "@/constants/numbers";
import { cn } from "cn";

import { printedWidthMm } from "../../model3d/cup-sector";
import { createSurfaces } from "../../model3d/surfaces";
import { areaSizeOf } from "../area-size";
import { gridColumns, orderAreas } from "./sheet-layout";
import { SheetCanvas } from "./SheetCanvas";
import { SheetToolbar } from "./SheetToolbar";
import { useSheetView } from "./use-sheet-view";

import type { CustomizationTemplate, MeasuredModel } from "../../model3d/model-types";

/**
 * The flat sheet of every print area of the template, all at one scale (CF-03, owner decision 2026-12-21): a cup's
 * body fills the panel; the faces of a bag or a box go in a grid or in one row in the order it unfolds, scrolled
 * sideways. − / + / "Vừa khung" zoom them together. `large` is the panel expanded over the page: the scale follows its
 * width.
 */
export function PrintSheets({
  template,
  model,
  stamp,
  large = false,
}: {
  template: CustomizationTemplate;
  model: MeasuredModel;
  stamp: string;
  large?: boolean;
}) {
  const surfaces = useMemo(() => createSurfaces(template), [template]);
  const areas = template.printAreas.filter((area) => surfaces.byCode[area.code]);
  const sheets = areas.map((area) => ({
    code: area.code,
    width: surfaces.byCode[area.code]?.flatBounds.width ?? 0,
    height: surfaces.byCode[area.code]?.flatBounds.height ?? 0,
  }));
  const {
    frameRef,
    scrollRef,
    layout,
    setLayout,
    zoom,
    zoomIn,
    zoomOut,
    fit,
    cssPxPerMm,
    overflows,
  } = useSheetView(sheets);
  const several = areas.length > 1;
  const row = several && layout === "row";
  const widest = Math.max(...sheets.map((sheet) => sheet.width));

  return (
    // The panel's whole height: the sheets in a box of fixed height (the 3D stage's), the bar at its foot. Zooming
    // scrolls inside the box; the page never grows or shrinks with it.
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div ref={frameRef} className={cn("relative", large ? "min-h-0 flex-1" : "h-112")}>
        <div ref={scrollRef} className="absolute inset-0 overflow-auto">
          {/* Centred while it fits, scrolled from its start once it is bigger. */}
          <div className="flex min-h-full w-max min-w-full">
            <div
              className={cn(
                "m-auto gap-4",
                row ? "flex items-start" : several ? "grid" : "flex justify-center",
              )}
              // The grid's columns are as wide as the widest face, framed: a side sits centred in its column.
              style={
                several && !row
                  ? {
                      gridTemplateColumns: `repeat(${gridColumns(areas.length)}, ${widest * cssPxPerMm + VIEW.sheetFramePx}px)`,
                    }
                  : undefined
              }
            >
              {orderAreas(areas, layout).map((area) => {
                const surface = surfaces.byCode[area.code];
                if (!surface) return null;
                const seamAtMm =
                  model.kind === "parametric-cup" ? printedWidthMm(model, surface) : null;
                const size = areaSizeOf(area, model);
                return (
                  <div key={area.code}>
                    <SheetCanvas
                      fill={several && !row}
                      name={area.name}
                      caption={
                        size.tapered
                          ? LABELS.taperedCaption(area.name, size.text)
                          : LABELS.sheetCaption(area.name, size.text)
                      }
                      surface={surface}
                      seamAtMm={seamAtMm}
                      cssPxPerMm={cssPxPerMm}
                      stamp={stamp}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      {several ? (
        // Its line is always kept, shown only when a row scrolls: the panel never changes height with it.
        <p
          aria-hidden={!(row && overflows)}
          className={cn("text-ink-tertiary text-xs", !(row && overflows) && "invisible")}
        >
          {LABELS.sheetScrollHint}
        </p>
      ) : null}
      <SheetToolbar
        several={several}
        isBox={model.kind === "parametric-box"}
        layout={layout}
        onLayout={setLayout}
        zoom={zoom}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onFit={fit}
      />
    </div>
  );
}
