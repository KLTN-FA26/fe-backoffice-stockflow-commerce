"use client";

import { LayoutGrid, Rows3, Scan, ZoomIn, ZoomOut } from "lucide-react";

import { MODEL3D_VIEW_LABELS as LABELS } from "@/constants/labels-model3d";
import { MODEL3D_VIEW as VIEW } from "@/constants/numbers";
import { Button } from "@/components/ui/button";

import type { SheetLayout } from "./sheet-layout";

const LAYOUTS = [
  { value: "grid", icon: LayoutGrid },
  { value: "row", icon: Rows3 },
] as const satisfies ReadonlyArray<{ value: SheetLayout; icon: typeof LayoutGrid }>;

/** The sheets' bar (CF-03): grid ↔ one row (several sheets only), then − / zoom / + and "Vừa khung". */
export function SheetToolbar({
  several,
  isBox,
  layout,
  onLayout,
  zoom,
  onZoomIn,
  onZoomOut,
  onFit,
}: {
  several: boolean;
  /** A box's grid has three columns and its row another order: the buttons say so. */
  isBox: boolean;
  layout: SheetLayout;
  onLayout: (layout: SheetLayout) => void;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
}) {
  const names = isBox ? LABELS.boxSheetLayout : LABELS.sheetLayout;
  const hints = isBox ? LABELS.boxSheetLayoutHint : LABELS.sheetLayoutHint;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      {several ? (
        <div role="group" aria-label={LABELS.sheetLayoutGroup} className="flex gap-1">
          {LAYOUTS.map(({ value, icon: Icon }) => (
            <Button
              key={value}
              type="button"
              variant={layout === value ? "secondary" : "ghost"}
              size="sm"
              aria-pressed={layout === value}
              title={hints[value]}
              onClick={() => onLayout(value)}
            >
              <Icon aria-hidden className="size-3.5" />
              {names[value]}
            </Button>
          ))}
        </div>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label={LABELS.sheetZoomOut}
          disabled={zoom <= VIEW.sheetZoomMin}
          onClick={onZoomOut}
        >
          <ZoomOut aria-hidden className="size-3.5" />
        </Button>
        <span
          className="text-ink-secondary w-12 text-center text-xs tabular-nums"
          aria-live="polite"
        >
          {LABELS.sheetZoomLevel(Math.round(zoom * 100))}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label={LABELS.sheetZoomIn}
          disabled={zoom >= VIEW.sheetZoomMax}
          onClick={onZoomIn}
        >
          <ZoomIn aria-hidden className="size-3.5" />
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onFit}>
          <Scan aria-hidden className="size-3.5" />
          {LABELS.sheetFit}
        </Button>
      </div>
    </div>
  );
}
