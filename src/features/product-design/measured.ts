/**
 * The values of a template its `.glb` determines (BE `ModelFileRules`, origin/develop d47ed4ae): a cup's mouth and base
 * diameters, height and the print band's distance to mouth and base; a bag's width, gusset, height, top fold and bottom
 * margin (all measured on the file since kltn-docs 01 §4.10, 2026-12-03); a box's width, depth and height; and the
 * model's kind. The rest (a cup's rim, the material) is not compared.
 *
 * A save without a new file must send these values as they were read: the BE compares them in hundredths of a
 * millimetre (`Math.round(mm * 100)`, `ModelFileRules.hundredths`) and answers 409 PRINT_CONFIG_MODEL_FILE_REQUIRED to
 * any difference, including a template written before it had a model (any model is then a change of kind).
 */
import type { MeasuredModel } from "./model3d";

export type MeasuredKey =
  | "topDiameterMm"
  | "bottomDiameterMm"
  | "heightMm"
  | "bandTopOffsetMm"
  | "bandBottomOffsetMm"
  | "widthMm"
  | "gussetMm"
  | "depthMm"
  | "topFoldMm"
  | "bottomMarginMm";

export interface MeasuredFigure {
  readonly key: MeasuredKey;
  readonly value: number;
}

/** The figures shown as "measured from the file". */
export function measuredFigures(model: MeasuredModel): readonly MeasuredFigure[] {
  if (model.kind === "parametric-cup") {
    return [
      { key: "topDiameterMm", value: model.topDiameterMm },
      { key: "bottomDiameterMm", value: model.bottomDiameterMm },
      { key: "heightMm", value: model.heightMm },
      { key: "bandTopOffsetMm", value: model.bandTopOffsetMm },
      { key: "bandBottomOffsetMm", value: model.bandBottomOffsetMm },
    ];
  }
  if (model.kind === "parametric-box") {
    return [
      { key: "widthMm", value: model.widthMm },
      { key: "depthMm", value: model.depthMm },
      { key: "heightMm", value: model.heightMm },
    ];
  }
  return [
    { key: "widthMm", value: model.widthMm },
    { key: "gussetMm", value: model.gussetMm },
    { key: "heightMm", value: model.heightMm },
    { key: "topFoldMm", value: model.topFoldMm },
    { key: "bottomMarginMm", value: model.bottomMarginMm },
  ];
}

/** Millimetres in hundredths, as the BE compares them (`Math.round` rounds half up in Java and in JS alike). */
const hundredths = (mm: number): number => Math.round(mm * 100);

/**
 * True when `next` changes a value the file determines: another kind (or no stored model at all), or a measured
 * figure that differs in hundredths of a millimetre.
 */
export function measuredChanged(previous: MeasuredModel | null, next: MeasuredModel): boolean {
  if (!previous || previous.kind !== next.kind) return true;
  if (previous.kind === "parametric-cup" && next.kind === "parametric-cup") {
    const keys = [
      "topDiameterMm",
      "bottomDiameterMm",
      "heightMm",
      "bandTopOffsetMm",
      "bandBottomOffsetMm",
    ] as const;
    return keys.some((key) => hundredths(previous[key]) !== hundredths(next[key]));
  }
  if (previous.kind === "parametric-bag" && next.kind === "parametric-bag") {
    const keys = ["widthMm", "gussetMm", "heightMm", "topFoldMm", "bottomMarginMm"] as const;
    return keys.some((key) => hundredths(previous[key]) !== hundredths(next[key]));
  }
  if (previous.kind === "parametric-box" && next.kind === "parametric-box") {
    const keys = ["widthMm", "depthMm", "heightMm"] as const;
    return keys.some((key) => hundredths(previous[key]) !== hundredths(next[key]));
  }
  return true;
}
