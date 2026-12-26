/**
 * The rules of BE `PrintConfigRules` (origin/develop 3672ffb7) that need the model, checked before a save so the
 * refusal shows on the input that causes it instead of coming back from the server. Pure.
 *
 *  - `measuredFaults`: the figures the file determines (`requireCup` / `requireBag`). No input can fix them: they are
 *    reported as the save's sentence, before anything is sent.
 *    A bag's top fold and bottom margin are measured too (kltn-docs 01 §4.10, 2026-12-03): nothing of the model is typed.
 *
 * Storefront spec `2026-11-18-tui-giay-tam-trai-phang.md` §5 (commit 0c4132f) lists them for the back office.
 */
import {
  PRINT_CONFIG_FIGURE_LABELS as FIGURE,
  PRINT_CONFIG_SCHEMA_MESSAGES as M,
} from "@/constants/labels-print-config";
import { PRINT_CONFIG_LIMITS as LIMITS } from "@/constants/numbers";

import { cupSlantMm } from "./model3d/cup-sector";

import type { BagModel, BoxModel, CupModel, MeasuredModel } from "./model3d/model-types";
import type { MeasuredKey } from "./measured";

export interface MeasuredFault {
  key: MeasuredKey;
  message: string;
}

/** BE `requirePositive`: `0 < value ≤ 2000`; `requireNonNegative`: `0 ≤ value ≤ 2000`. */
function rangeFault(key: MeasuredKey, value: number, positive: boolean): MeasuredFault | null {
  const max = LIMITS.modelFigureMaxMm;
  const low = positive ? !(value > 0) : !(value >= 0);
  if (!low && value <= max) return null;
  const message = positive
    ? M.measuredPositive(FIGURE[key], max)
    : M.measuredNonNegative(FIGURE[key], max);
  return { key, message };
}

function cupFaults(cup: CupModel): MeasuredFault[] {
  const sizes = ["topDiameterMm", "bottomDiameterMm", "heightMm"] as const;
  const offsets = ["bandTopOffsetMm", "bandBottomOffsetMm"] as const;
  const ranged = [
    ...sizes.map((key) => rangeFault(key, cup[key], true)),
    ...offsets.map((key) => rangeFault(key, cup[key], false)),
  ].filter((fault): fault is MeasuredFault => fault !== null);
  if (ranged.length > 0) return ranged;
  // BE `MIN_CUP_DIAMETER_MM`: below 10 mm the cone's apex is too close for the unrolled band to mean anything.
  const small = sizes
    .filter((key) => cup[key] < LIMITS.cupMinSizeMm)
    .map((key) => ({ key, message: M.cupTooSmall(FIGURE[key], LIMITS.cupMinSizeMm) }));
  if (small.length > 0) return small;
  // BE `BaseWiderThanRim`, then `NoBand` (both offset fields named; the screen names the band once).
  if (cup.bottomDiameterMm > cup.topDiameterMm) {
    return [{ key: "bottomDiameterMm", message: M.baseWiderThanRim }];
  }
  if (cup.bandTopOffsetMm + cup.bandBottomOffsetMm >= cupSlantMm(cup)) {
    return [{ key: "bandTopOffsetMm", message: M.noBand }];
  }
  return [];
}

function bagFaults(bag: BagModel): MeasuredFault[] {
  const ranged = [
    rangeFault("widthMm", bag.widthMm, true),
    rangeFault("gussetMm", bag.gussetMm, true),
    rangeFault("heightMm", bag.heightMm, true),
    rangeFault("topFoldMm", bag.topFoldMm, false),
    rangeFault("bottomMarginMm", bag.bottomMarginMm, false),
  ].filter((fault): fault is MeasuredFault => fault !== null);
  if (ranged.length > 0) return ranged;
  // BE `NoPrintedHeight` (kltn-docs 01 §4.10, 2026-12-03): the two unprinted bands must leave a side to print on.
  if (bag.topFoldMm + bag.bottomMarginMm >= bag.heightMm) {
    return [{ key: "topFoldMm", message: M.noPrintedHeight }];
  }
  return [];
}

/** A box is printed to the edges of its faces: three sizes, and no band to leave room for. */
function boxFaults(box: BoxModel): MeasuredFault[] {
  return (["widthMm", "depthMm", "heightMm"] as const)
    .map((key) => rangeFault(key, box[key], true))
    .filter((fault): fault is MeasuredFault => fault !== null);
}

/** The faults of the figures read from the file, in the BE's order. */
export function measuredFaults(model: MeasuredModel): MeasuredFault[] {
  switch (model.kind) {
    case "parametric-cup":
      return cupFaults(model);
    case "parametric-bag":
      return bagFaults(model);
    case "parametric-box":
      return boxFaults(model);
  }
}
