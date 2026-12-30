"use client";

import { useMemo } from "react";

import { DESIGN_ARTWORK_LABELS as LABELS } from "@/constants/labels-design-artwork";
import { DESIGN_ARTWORK as ART } from "@/constants/numbers";

import { createSurfaces } from "../../model3d/surfaces";
import { formatMm } from "../format-mm";
import { drawArtworkSheet, readSheetColours } from "./artwork-sheet";
import { SheetCanvas } from "./SheetCanvas";
import { SheetsFrame } from "./SheetsFrame";

import type { Artwork } from "../../artwork/read-artwork";
import type { PaperColours } from "../../model3d/paper";

/** The customer's design flat, one sheet per print area, on the colour of the product's stock. */
export function ArtworkSheets({
  artwork,
  papers,
  stamp,
  large,
}: {
  artwork: Artwork;
  /** The stock of each print area; one left out is see-through or not known, and is drawn on a neutral ground. */
  papers: PaperColours;
  stamp: string;
  large: boolean;
}) {
  const { source, pictures } = artwork;
  const surfaces = useMemo(() => createSurfaces(source), [source]);
  return (
    <SheetsFrame
      areas={source.printAreas}
      surfaces={surfaces}
      isBox={source.model.kind === "parametric-box"}
      large={large}
      renderSheet={(area, surface, view) => {
        const { width, height } = surface.areaBounds;
        const size = `${formatMm(width)} × ${formatMm(height)}`;
        const paper = papers[area.code];
        return (
          <SheetCanvas
            {...view}
            label={LABELS.sheetLabel(area.name)}
            caption={
              surface.kind === "sector"
                ? LABELS.fanCaption(area.name, size)
                : LABELS.sheetCaption(area.name, size)
            }
            surface={surface}
            repaintOn={`${stamp}:${paper ?? ""}`}
            paint={(canvas, pxPerMm, dpr) => {
              const { lines, seeThrough } = readSheetColours();
              drawArtworkSheet(canvas, surface, {
                picture: pictures.get(area.code),
                paper: paper ?? seeThrough,
                lines,
                pxPerMm,
                linePx: ART.sheetLineCssPx * dpr,
              });
            }}
          />
        );
      }}
    />
  );
}
