/** The defaults as label / value rows for display (the figures the file cannot tell, to be confirmed). */
import { PRINT_CONFIG_SCREEN_LABELS } from "@/constants/labels-print-config";

import { formatMm } from "./format-mm";

import { figureRows } from "../selectors";

import type { BagModel, CupModel } from "../model3d/model-types";
import type { ModelKind, PrintDefaultsValues } from "./print-defaults";

export interface ValueRow {
  readonly label: string;
  readonly value: string;
}

const ROWS = PRINT_CONFIG_SCREEN_LABELS.defaultRows;
const ADVANCED = PRINT_CONFIG_SCREEN_LABELS.advanced;

/**
 * What the file gives: its figures in mm, then the material read from its `stock:<code>` (kltn-docs 01 §4.10,
 * 2026-12-02), read-only on the measured report and on the saved configuration alike.
 */
export function measuredRows(model: CupModel | BagModel): ValueRow[] {
  const material =
    model.kind === "parametric-cup"
      ? ADVANCED.cupMaterials[model.material]
      : ADVANCED.bagMaterials[model.material];
  return [
    ...figureRows(model).map(({ label, value }) => ({ label, value: formatMm(value) })),
    { label: ROWS.material, value: material },
  ];
}

/** A cup has none: its material is read from the file (kltn-docs 01 §4.10, 2026-12-02), its rim measured. */
export function defaultRows(kind: ModelKind, d: PrintDefaultsValues): ValueRow[] {
  if (kind === "parametric-cup") return [];
  return [
    { label: ROWS.topFoldMm, value: formatMm(d.topFoldMm) },
    { label: ROWS.handle, value: ADVANCED.handles[d.handle] },
  ];
}
