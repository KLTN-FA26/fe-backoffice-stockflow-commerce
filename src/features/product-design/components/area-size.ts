import { MODEL3D_VIEW_LABELS as LABELS } from "@/constants/labels-model3d";

import { taperedBandOf } from "../model3d/cup-sector";
import { formatMm } from "./format-mm";

import type { BagModel, CupModel } from "../model3d/model-types";

type Sized = { code: string; widthMm: number; heightMm: number };

/**
 * The size of a print area as the print-config screen says it: "rộng × cao". A tapered cup's body unrolls to a fan, so
 * its "rộng × cao" is the fan's box (the print file's page) and the band itself is named beside it (CF-01, owner
 * decision 2026-12-21): its height down the wall and its length round the cup at the top and the bottom.
 * `tapered`: whether the answer is the long form.
 */
export function areaSizeOf(
  area: Sized,
  model: CupModel | BagModel | null | undefined,
): { text: string; tapered: boolean } {
  const box = `${formatMm(area.widthMm)} × ${formatMm(area.heightMm)}`;
  const band =
    model?.kind === "parametric-cup" && area.code === "BODY" ? taperedBandOf(model) : null;
  if (!band) return { text: box, tapered: false };
  return {
    text: LABELS.taperedSize(
      box,
      formatMm(band.heightMm),
      formatMm(band.topMm),
      formatMm(band.bottomMm),
    ),
    tapered: true,
  };
}
