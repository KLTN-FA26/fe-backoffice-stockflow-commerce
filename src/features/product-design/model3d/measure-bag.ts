// Ported from stockflow-storefront src/features/product-design/engine/model3d/measure-bag.ts
import { MODEL3D_LIMITS } from "@/constants/numbers";

import { issueMessages, type ModelIssue, modelIssue } from "./issues";
import { frontIssues, measureWalls, type WallInputs, type WallShapes } from "./measure-face";
import { round2, type WallCode } from "./measure-types";

import type { BagModel } from "./model-types";

const { bagHeightRangeMm: BAG_HEIGHT_RANGE_MM, shapeToleranceMm: SHAPE_TOLERANCE_MM } =
  MODEL3D_LIMITS;

export type BagAnalysis = {
  shapes: WallShapes;
  model: BagModel | null;
  issues: ModelIssue[];
};

/**
 * The bag from its print faces and the top of its body (every mesh but a trim such as a handle). As a cup's bands
 * (kltn-docs 01 §4.10, 2026-12-03): the height is the body's, the top fold the body above the print faces, the bottom
 * margin the body below them — the person who builds the model decides both. A body that does not stand on Y 0 is
 * BASE_NOT_AT_ZERO (`measure.ts`), and its faces then differ from the template (`compare-template.ts`).
 */
export function measureBag(
  faces: WallInputs,
  context: { material: BagModel["material"]; body: { bottomYMm: number; topYMm: number } | null },
): BagAnalysis {
  const { shapes, issues } = measureWalls(faces, BAG_HEIGHT_RANGE_MM);
  if (issues.some((i) => i.level === "error")) return { shapes, model: null, issues };
  issues.push(...frontIssues(faces, shapes));

  const widthFace = shapes.FRONT ?? shapes.BACK;
  const sideCode: WallCode | null = shapes.LEFT ? "LEFT" : shapes.RIGHT ? "RIGHT" : null;
  const side = sideCode ? shapes[sideCode] : null;
  const planes =
    shapes.FRONT && shapes.BACK ? Math.abs(shapes.FRONT.offsetMm - shapes.BACK.offsetMm) : null;

  let gusset: number | null = null;
  if (side) {
    gusset = side.widthMm;
    if (planes !== null && Math.abs(planes - side.widthMm) > SHAPE_TOLERANCE_MM) {
      const name = (sideCode && faces[sideCode]?.name) || "print:LEFT";
      issues.push(
        modelIssue(
          "GUSSET_MISMATCH",
          issueMessages.gussetMismatch(name, side.widthMm, planes),
          name,
        ),
      );
    }
  } else if (planes !== null) {
    gusset = round2(planes);
  }

  if (!widthFace || gusset === null || gusset <= 0) {
    issues.push(modelIssue("BAG_MODEL_INCOMPLETE", issueMessages.bagIncomplete()));
    return { shapes, model: null, issues };
  }

  const printTop = widthFace.bottomYMm + widthFace.heightMm;
  const bodyTop = Math.max(printTop, context.body?.topYMm ?? printTop);
  const bodyBottom = Math.min(widthFace.bottomYMm, context.body?.bottomYMm ?? widthFace.bottomYMm);
  return {
    shapes,
    model: {
      kind: "parametric-bag",
      widthMm: widthFace.widthMm,
      gussetMm: gusset,
      heightMm: round2(bodyTop - bodyBottom),
      topFoldMm: round2(Math.max(0, bodyTop - printTop)),
      bottomMarginMm: round2(widthFace.bottomYMm - bodyBottom),
      material: context.material,
    },
    issues,
  };
}
