import { MODEL3D_DIFFERENCE_MESSAGES as MESSAGES } from "@/constants/labels-model3d";
import { MODEL3D_LIMITS } from "@/constants/numbers";

import { boxFaceSize } from "./box-faces";
import { COMPARISON_TOLERANCE_MM } from "./issues";
import { isWall, type PrintShape, type WallCode } from "./measure-types";

import type { FaceShape, PanelShape } from "./measure-types";
import type { BagModel, BoxModel, PrintAreaCode } from "./model-types";

/** Exactly 1 mm off passes, float noise does not flip it. */
export const TOLERANCE_MM = COMPARISON_TOLERANCE_MM + 1e-9;

const { lidPlayMm: LID_PLAY_MM } = MODEL3D_LIMITS;

/** The sentence about one figure that differs, or nothing. */
export const differs = (label: string, file: number, template: number): string[] =>
  Math.abs(file - template) > TOLERANCE_MM ? [MESSAGES.value(label, file, template)] : [];

type WallPlace = { widthMm: number; heightMm: number; bottomYMm: number; planeMm: number };

/** Where the template has an upright face: FRONT at z +depth/2, BACK −depth/2, RIGHT at x +width/2, LEFT −width/2. */
function wallPlace(code: WallCode, model: BagModel | BoxModel): WallPlace {
  const isBox = model.kind === "parametric-box";
  const depthMm = isBox ? model.depthMm : model.gussetMm;
  const isSide = code === "LEFT" || code === "RIGHT";
  const halfMm = (isSide ? model.widthMm : depthMm) / 2;
  return {
    widthMm: isSide ? depthMm : model.widthMm,
    heightMm: isBox ? model.heightMm : model.heightMm - model.topFoldMm - model.bottomMarginMm,
    // A bag's printed face starts above the bottom margin (kltn-docs 01 §4.10, 2026-12-03); a box has none.
    bottomYMm: isBox ? 0 : model.bottomMarginMm,
    planeMm: code === "FRONT" || code === "RIGHT" ? halfMm : -halfMm,
  };
}

function wallDifferences(code: WallCode, shape: FaceShape, model: BagModel | BoxModel): string[] {
  const place = wallPlace(code, model);
  const offCentre = Math.abs(shape.centreMm);
  return [
    ...differs(MESSAGES.faceWidth(code), shape.widthMm, place.widthMm),
    ...differs(MESSAGES.faceHeight(code), shape.heightMm, place.heightMm),
    ...differs(MESSAGES.faceBaseY(code), shape.bottomYMm, place.bottomYMm),
    ...differs(MESSAGES.facePlane(code), shape.offsetMm, place.planeMm),
    // Where the face lies along its own width: `printGeometry` measures `s` from the template's
    // centre line, so a face shifted sideways would put the artwork off by the same amount.
    ...(offCentre > TOLERANCE_MM ? [MESSAGES.faceOffCentre(code, offCentre, shape.centreMm)] : []),
  ];
}

/** The base is the box's whole footprint, on the table. */
function baseDifferences(shape: PanelShape, model: BoxModel): string[] {
  const { widthMm, heightMm: depthMm } = boxFaceSize("BOTTOM", model);
  return [
    ...differs(MESSAGES.faceWidth("BOTTOM"), shape.widthMm, widthMm),
    ...differs(MESSAGES.faceDepth("BOTTOM"), shape.depthMm, depthMm),
    ...differs(MESSAGES.facePlane("BOTTOM"), shape.yMm, 0),
    ...differs(MESSAGES.panelCentre("BOTTOM", "X"), shape.centreXMm, 0),
    ...differs(MESSAGES.panelCentre("BOTTOM", "Z"), shape.centreZMm, 0),
  ];
}

/** The lid lies loose between the walls: it may be a little smaller than the box, but never reaches past it. */
function lidDifferences(shape: PanelShape, model: BoxModel): string[] {
  const { widthMm, heightMm: depthMm } = boxFaceSize("TOP", model);
  const within = (label: string, file: number, from: number, to: number) =>
    file < from - TOLERANCE_MM || file > to + TOLERANCE_MM
      ? [MESSAGES.lidRange(label, file, from, to)]
      : [];
  const outside = (axis: string, centreMm: number, sizeMm: number, boxMm: number) => {
    const overMm = Math.abs(centreMm) + sizeMm / 2 - boxMm / 2;
    // A lid larger than the box is told by its size; here it is one of the right size pushed out to a side.
    return overMm > TOLERANCE_MM && sizeMm <= boxMm + TOLERANCE_MM
      ? [MESSAGES.lidOutside(axis, overMm)]
      : [];
  };
  const { heightMm } = model;
  return [
    ...within(MESSAGES.faceWidth("TOP"), shape.widthMm, widthMm - LID_PLAY_MM, widthMm),
    ...within(MESSAGES.faceDepth("TOP"), shape.depthMm, depthMm - LID_PLAY_MM, depthMm),
    ...within(MESSAGES.facePlane("TOP"), shape.yMm, heightMm - LID_PLAY_MM, heightMm + LID_PLAY_MM),
    ...outside("X", shape.centreXMm, shape.widthMm, widthMm),
    ...outside("Z", shape.centreZMm, shape.depthMm, depthMm),
  ];
}

/** The figures of one flat face of a bag or a box that differ from the template's, at absolute positions. */
export function faceDifferences(
  code: PrintAreaCode,
  shape: PrintShape,
  model: BagModel | BoxModel,
): string[] {
  const isBox = model.kind === "parametric-box";
  if (shape.kind === "band") return [MESSAGES.bandInsteadOfFace(code, isBox ? "hộp" : "túi")];
  if (shape.kind === "face" && isWall(code)) return wallDifferences(code, shape, model);
  if (shape.kind === "panel" && isBox) {
    if (code === "TOP") return lidDifferences(shape, model);
    if (code === "BOTTOM") return baseDifferences(shape, model);
  }
  return [MESSAGES.otherFace(code)];
}
