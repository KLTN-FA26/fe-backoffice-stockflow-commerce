/** The measured figures as label / value rows for display. */
import { PRINT_CONFIG_SCREEN_LABELS } from "@/constants/labels-print-config";

import { materialLabel, type PrintMaterial } from "@/lib/references/print-materials";

import { formatMm } from "./format-mm";

import { figureRows } from "../selectors";

import type { MeasuredModel } from "../model3d/model-types";

export interface ValueRow {
  readonly label: string;
  readonly value: string;
}

const ROWS = PRINT_CONFIG_SCREEN_LABELS.defaultRows;

/** The shape a kind of model has in the print materials: a material's code is unique only within its shape. */
const SHAPE_OF: Readonly<Record<MeasuredModel["kind"], string>> = {
  "parametric-cup": "CUP",
  "parametric-bag": "BAG",
  "parametric-box": "BOX",
};

/**
 * What the file gives: its figures in mm, then the material read from its `stock:<code>` (kltn-docs 01 §4.10,
 * 2026-12-02), read-only on the measured report and on the saved configuration alike.
 */
export function measuredRows(
  model: MeasuredModel,
  materials?: readonly PrintMaterial[],
): ValueRow[] {
  // The name from the print materials (data, 2026-12-20); the code while they are not read.
  const material = materialLabel(materials, SHAPE_OF[model.kind], model.material);
  return [
    ...figureRows(model).map(({ label, value }) => ({ label, value: formatMm(value) })),
    { label: ROWS.material, value: material },
  ];
}
