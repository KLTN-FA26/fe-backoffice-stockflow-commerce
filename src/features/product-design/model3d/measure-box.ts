import { Vector3 } from "three";

import { MODEL3D_LIMITS } from "@/constants/numbers";

import { issueMessages, type ModelIssue, modelIssue } from "./issues";
import { type FaceInput, frontIssues, measureWalls, range } from "./measure-face";
import {
  type BoxCode,
  PANEL_CODES,
  type PanelCode,
  type PanelShape,
  type PrintShape,
  round2,
} from "./measure-types";
import { mostlyInward } from "./measure-winding";

import type { BoxModel } from "./model-types";

const {
  boxHeightRangeMm: BOX_HEIGHT_RANGE_MM,
  lidShapeToleranceMm: LID_TOLERANCE_MM,
  shapeToleranceMm: SHAPE_TOLERANCE_MM,
} = MODEL3D_LIMITS;

/** Which way a panel looks, and how far it may be from a level rectangle: a lid is loose card, a base is what stands. */
const PANELS: Record<PanelCode, { outward: Vector3; toleranceMm: number }> = {
  TOP: { outward: new Vector3(0, 1, 0), toleranceMm: LID_TOLERANCE_MM },
  BOTTOM: { outward: new Vector3(0, -1, 0), toleranceMm: SHAPE_TOLERANCE_MM },
};

/** The lid or the base: a level rectangle, its width along the world x and its depth along the world z. */
function measurePanel(
  { name, points }: FaceInput,
  toleranceMm: number,
): { shape: PanelShape | null; issue: ModelIssue | null } {
  const [x0, x1] = range(points.map((p) => p.x));
  const [y0, y1] = range(points.map((p) => p.y));
  const [z0, z1] = range(points.map((p) => p.z));
  if (y1 - y0 > toleranceMm) {
    const message = issueMessages.notLevel(name, y1 - y0, toleranceMm);
    return { shape: null, issue: modelIssue("NOT_PLANAR", message, name) };
  }
  // As for a wall: vertices inside are fine, what makes a rectangle is one at each corner of its bounding box.
  const near = (v: number, edge: number) => Math.abs(v - edge) <= toleranceMm;
  const hasCorner = (x: number, z: number) => points.some((p) => near(p.x, x) && near(p.z, z));
  const cornered = [x0, x1].every((x) => [z0, z1].every((z) => hasCorner(x, z)));
  if (!cornered || x1 - x0 <= SHAPE_TOLERANCE_MM || z1 - z0 <= SHAPE_TOLERANCE_MM) {
    const message = issueMessages.notRectangular(name, toleranceMm);
    return { shape: null, issue: modelIssue("NOT_RECTANGULAR", message, name) };
  }
  return {
    shape: {
      kind: "panel",
      widthMm: round2(x1 - x0),
      depthMm: round2(z1 - z0),
      yMm: round2((y0 + y1) / 2),
      centreXMm: round2((x0 + x1) / 2),
      centreZMm: round2((z0 + z1) / 2),
    },
    issue: null,
  };
}

export type BoxAnalysis = {
  /** one entry per face given; null when that face failed its own checks */
  shapes: Partial<Record<BoxCode, PrintShape | null>>;
  model: BoxModel | null;
  issues: ModelIssue[];
};

/**
 * The closed box from its print faces: the width of FRONT, the depth of a side wall, and the height from what the model
 * stands on up to the top edge of the walls. The lid is not measured against: it lies between the walls, a little
 * smaller than the box (`compare-faces.ts` says how much). Which faces are missing is told by the caller (`missingFaces`).
 */
export function measureBox(
  faces: Partial<Record<BoxCode, FaceInput>>,
  context: { material: BoxModel["material"]; body: { bottomYMm: number } | null },
): BoxAnalysis {
  const { shapes: walls, issues } = measureWalls(faces, BOX_HEIGHT_RANGE_MM);
  const shapes: BoxAnalysis["shapes"] = { ...walls };
  const wrongUnits = issues.some((issue) => issue.code === "BAD_UNITS");
  for (const code of PANEL_CODES) {
    const face = faces[code];
    if (!face) continue;
    shapes[code] = null;
    // The walls already say the file is in the wrong unit: a lid the size of a pinhead says it no better.
    if (wrongUnits) continue;
    const { outward, toleranceMm } = PANELS[code];
    const { shape, issue } = measurePanel(face, toleranceMm);
    shapes[code] = shape;
    if (issue) issues.push(issue);
    if (shape && mostlyInward(face.points, face.triangles, () => outward)) {
      issues.push(modelIssue("FACES_INWARD", issueMessages.facesInward(face.name), face.name));
    }
  }
  if (issues.some((issue) => issue.level === "error")) return { shapes, model: null, issues };
  issues.push(...frontIssues(faces, walls));

  const across = walls.FRONT ?? walls.BACK;
  const side = walls.LEFT ?? walls.RIGHT;
  if (!across || !side) {
    issues.push(modelIssue("BOX_MODEL_INCOMPLETE", issueMessages.boxIncomplete()));
    return { shapes, model: null, issues };
  }
  const topYMm = across.bottomYMm + across.heightMm;
  const bottomYMm = Math.min(across.bottomYMm, context.body?.bottomYMm ?? across.bottomYMm);
  return {
    shapes,
    model: {
      kind: "parametric-box",
      widthMm: across.widthMm,
      depthMm: side.widthMm,
      heightMm: round2(topYMm - bottomYMm),
      material: context.material,
    },
    issues,
  };
}
