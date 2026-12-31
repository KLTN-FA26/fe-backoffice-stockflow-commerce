"use client";

import { useMemo } from "react";

import { MODEL3D_VIEW_LABELS as LABELS } from "@/constants/labels-model3d";

import { printedWidthMm } from "../../model3d/cup-sector";
import { readGridColors } from "../../model3d/grid-colors";
import { cellPrefixOf, drawGridTexture } from "../../model3d/grid-texture";
import { createSurfaces } from "../../model3d/surfaces";
import { areaSizeOf } from "../area-size";
import { SheetCanvas } from "./SheetCanvas";
import { SheetsFrame } from "./SheetsFrame";

import type { CustomizationTemplate, MeasuredModel } from "../../model3d/model-types";

/**
 * The flat sheet of every print area of the template with the same numbered grid as on the model (`SheetsFrame`).
 * `large` is the panel expanded over the page: the scale follows its width.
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
  return (
    <SheetsFrame
      areas={template.printAreas}
      surfaces={surfaces}
      isBox={model.kind === "parametric-box"}
      large={large}
      renderSheet={(area, surface, view) => {
        const size = areaSizeOf(area, model);
        return (
          <SheetCanvas
            {...view}
            label={LABELS.sheetLabel(area.name)}
            caption={
              size.tapered
                ? LABELS.taperedCaption(area.name, size.text)
                : LABELS.sheetCaption(area.name, size.text)
            }
            surface={surface}
            repaintOn={stamp}
            paint={(canvas, pxPerMm) =>
              drawGridTexture(canvas, surface, {
                pxPerMm,
                colors: readGridColors(),
                seamAtMm: model.kind === "parametric-cup" ? printedWidthMm(surface) : null,
                cellPrefix: cellPrefixOf(surface.code),
              })
            }
          />
        );
      }}
    />
  );
}
