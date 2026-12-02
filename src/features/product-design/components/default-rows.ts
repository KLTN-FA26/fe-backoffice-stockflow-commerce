/** The measured figures as label / value rows for display. */
import { PRINT_CONFIG_SCREEN_LABELS } from "@/constants/labels-print-config";

import { formatMm } from "./format-mm";

import { figureRows } from "../selectors";

import type { BagModel, CupModel } from "../model3d/model-types";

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
