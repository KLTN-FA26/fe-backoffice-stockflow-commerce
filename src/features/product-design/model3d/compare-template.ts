// Ported from stockflow-storefront src/features/product-design/engine/model3d/compare-template.ts
import { MODEL3D_DIFFERENCE_MESSAGES as MESSAGES } from "@/constants/labels-model3d";

import { differs, faceDifferences } from "./compare-faces";

import type { PrintShape } from "./measure-types";
import type { MeasuredModel, PrintAreaCode } from "./model-types";

/**
 * The print area a mesh carries the artwork of, and what of its surface the comparison reads. The
 * storefront passes its whole `PrintSurface` here; only `vRange` (`v` at the band's top and bottom
 * edge, distance from the rim along the slant) is read, and `bandVRangeOf` in `cup-sector.ts` gives
 * the same pair for a cup model.
 */
export type PrintTarget = { code: PrintAreaCode; surface: { vRange: readonly [number, number] } };

/**
 * The figures of one mapped mesh that differ from the template by more than 1 mm, at absolute
 * positions (never through `measurement.model`): a band against the template's printed band
 * (`surface.vRange` through `y = heightMm · (1 − v / slant)`, as `cup-mesh.ts` has it) and the cone
 * at those heights; a face against the template's face size, base and plane (`compare-faces.ts`).
 */
export function templateDifferences(
  { code, surface, shape }: PrintTarget & { shape: PrintShape | null },
  model: MeasuredModel,
): string[] {
  if (!shape) return [];
  if (model.kind !== "parametric-cup") return faceDifferences(code, shape, model);

  if (shape.kind !== "band") return [MESSAGES.faceInsteadOfBand(code)];
  const slant = Math.hypot(model.heightMm, (model.topDiameterMm - model.bottomDiameterMm) / 2);
  const [vTop, vBottom] = surface.vRange;
  const yAtV = (v: number) => model.heightMm * (1 - v / slant);
  const [yTop, yBottom] = [yAtV(vTop), yAtV(vBottom)];
  const diameterAt = (y: number) =>
    model.bottomDiameterMm + ((model.topDiameterMm - model.bottomDiameterMm) * y) / model.heightMm;
  return [
    ...differs(MESSAGES.bandTopY, shape.topYMm, yTop),
    ...differs(MESSAGES.bandBottomY, shape.bottomYMm, yBottom),
    ...differs(MESSAGES.bandTopDiameter, shape.topDiameterMm, diameterAt(yTop)),
    ...differs(MESSAGES.bandBottomDiameter, shape.bottomDiameterMm, diameterAt(yBottom)),
  ];
}
