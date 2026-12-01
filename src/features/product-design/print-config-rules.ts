/**
 * The rules of BE `PrintConfigRules` (origin/develop 3672ffb7) that need the model, checked before a save so the
 * refusal shows on the input that causes it instead of coming back from the server. Pure.
 *
 *  - `measuredFaults`: the figures the file determines (`requireCup` / `requireBag`). No input can fix them: they are
 *    reported as the save's sentence, before anything is sent.
 *  - `geometryFaults`: what the typed top fold does to a bag (`bagAreas`), on the field the BE names in `fieldErrors`.
 *    No seam, margin or bleed rule any more (owner decision 2026-12-01, kltn-docs 01 §4.10).
 *
 * Storefront spec `2026-11-18-tui-giay-tam-trai-phang.md` §5 (commit 0c4132f) lists them for the back office.
 */
import {
  PRINT_CONFIG_FIGURE_LABELS as FIGURE,
  PRINT_CONFIG_SCHEMA_MESSAGES as M,
  PRINT_CONFIG_SCREEN_LABELS,
} from "@/constants/labels-print-config";
import { PRINT_CONFIG_LIMITS as LIMITS } from "@/constants/numbers";
import { formatFixed } from "@/lib/format";

import { bagHeightFor } from "./measured";
import { cupSlantMm } from "./model3d/cup-sector";

import type { BagModel, CupModel } from "./model3d/model-types";
import type { MeasuredKey } from "./measured";

const V = PRINT_CONFIG_SCREEN_LABELS.advanced.validation;

export interface MeasuredFault {
  key: MeasuredKey;
  message: string;
}

/** The typed values the geometry depends on (the form's, or the stored model's fold). */
export interface GeometryInput {
  topFoldMm: number;
}

export interface GeometryFault {
  field: "topFoldMm";
  message: string;
}

/** An inclusive bound shown in hundredths, rounded down: the value shown passes. */
const atMost = (mm: number) => `${formatFixed(Math.floor(mm * 100 + 1e-9) / 100, 2)} mm`;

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

/**
 * The faults of the figures read from the file, in the BE's order. A bag's height is checked by `geometryFaults`
 * (it moves with the typed top fold).
 */
export function measuredFaults(model: CupModel | BagModel): MeasuredFault[] {
  if (model.kind === "parametric-cup") return cupFaults(model);
  return [
    rangeFault("widthMm", model.widthMm, true),
    rangeFault("gussetMm", model.gussetMm, true),
  ].filter((fault): fault is MeasuredFault => fault !== null);
}

function bagGeometry(bag: BagModel, d: GeometryInput): GeometryFault[] {
  // The sent height is the face plus the typed fold (`bagHeightFor`); BE `requirePositive` caps it at 2000 mm.
  const height = bagHeightFor(bag, d.topFoldMm);
  if (height <= LIMITS.modelFigureMaxMm) return [];
  const limit = atMost(LIMITS.modelFigureMaxMm - (height - d.topFoldMm));
  return [{ field: "topFoldMm", message: V.bagTooTall(limit, LIMITS.modelFigureMaxMm) }];
}

/**
 * What the typed values do to `model` (the file's, or the stored one): `[]` when the BE would take them. A cup has no
 * typed value the BE checks against its geometry. Nothing is checked on a model the BE refuses for its own figures
 * (`measuredFaults`): it never reaches these rules.
 */
export function geometryFaults(model: CupModel | BagModel, d: GeometryInput): GeometryFault[] {
  if (measuredFaults(model).length > 0) return [];
  return model.kind === "parametric-cup" ? [] : bagGeometry(model, d);
}
