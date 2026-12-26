/**
 * The file against the model that will be saved. `measureModel` reads each part on its own; where a bag or a box
 * stands, or a cup's band, is only judged against the template the figures and the defaults give (`templateDifferences`). A
 * difference of more than 1 mm means the artwork would be drawn off its place in the 3D view, so it is an error.
 */
import { MODEL3D_MISMATCH_MESSAGES as TEXT } from "@/constants/labels-model3d";

import { templateDifferences } from "../model3d/compare-template";
import { bandVRangeOf } from "../model3d/cup-sector";
import { BAG_CODES, BOX_CODES } from "../model3d/measure-types";
import { modelIssue } from "../model3d/issues";
import { PRODUCT_KIND } from "../model3d/model-types";

import type { ModelIssue } from "../model3d/issues";
import type { MeasuredModel } from "../model3d/model-types";
import type { PrintPart } from "./use-glb-reading";

export function fileDifferences(model: MeasuredModel, parts: readonly PrintPart[]): ModelIssue[] {
  const vRange = model.kind === "parametric-cup" ? bandVRangeOf(model) : ([0, 0] as const);
  const hint = TEXT.hint[PRODUCT_KIND[model.kind]];
  return parts.flatMap(({ printAreaCode, meshName, shape }) =>
    templateDifferences({ code: printAreaCode, surface: { vRange }, shape }, model).map(
      (difference) =>
        // `INVALID_GEOMETRY`: the closest code of `issues.ts` (an error about the shape of a print mesh).
        modelIssue("INVALID_GEOMETRY", TEXT.mismatch(difference, hint), meshName),
    ),
  );
}

/** A bag needs all four of its faces, a box all six (the save schema says so too): the ones the file lacks. */
export function missingFaces(
  model: MeasuredModel | null,
  parts: readonly PrintPart[],
): ModelIssue[] {
  if (model === null || model.kind === "parametric-cup") return [];
  const isBox = model.kind === "parametric-box";
  const present = new Set(parts.map((part) => part.printAreaCode));
  const missing = (isBox ? BOX_CODES : BAG_CODES)
    .filter((code) => !present.has(code))
    .map((code) => `print:${code}`);
  if (missing.length === 0) return [];
  const message = isBox ? TEXT.missingBoxFaces(missing) : TEXT.missingFaces(missing);
  return [modelIssue("INVALID_GEOMETRY", message)];
}
