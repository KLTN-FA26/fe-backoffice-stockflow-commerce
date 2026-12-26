// Split from stockflow-storefront src/features/product-design/engine/model3d/measure-bag.ts: one upright face, which a
// bag and a box are both made of.
import { Vector3 } from "three";

import { MODEL3D_LIMITS } from "@/constants/numbers";

import { issueMessages, type ModelIssue, modelIssue } from "./issues";
import { type FaceShape, round2, WALL_CODES, type WallCode } from "./measure-types";
import { mostlyInward } from "./measure-winding";

const { shapeToleranceMm: SHAPE_TOLERANCE_MM } = MODEL3D_LIMITS;

/** The direction each wall must look in (the front is +Z). */
const OUTWARD: Record<WallCode, Vector3> = {
  FRONT: new Vector3(0, 0, 1),
  BACK: new Vector3(0, 0, -1),
  RIGHT: new Vector3(1, 0, 0),
  LEFT: new Vector3(-1, 0, 0),
};

export type FaceInput = { name: string; points: Vector3[]; triangles: ArrayLike<number> };

export type WallInputs = Partial<Record<WallCode, FaceInput>>;
/** One entry per wall given; null when that wall failed its own checks. */
export type WallShapes = Partial<Record<WallCode, FaceShape | null>>;

export function range(values: number[]): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return [lo, hi];
}

/** FRONT/BACK lie in a plane of constant z, LEFT/RIGHT in a plane of constant x; each is a rectangle. */
function measureFace(
  code: WallCode,
  { name, points }: FaceInput,
  heightRangeMm: readonly [number, number],
): { shape: FaceShape | null; issue: ModelIssue | null } {
  const alongZ = code === "FRONT" || code === "BACK";
  const fail = (issue: ModelIssue) => ({ shape: null, issue });

  const [n0, n1] = range(points.map((p) => (alongZ ? p.z : p.x)));
  if (n1 - n0 > SHAPE_TOLERANCE_MM) {
    return fail(modelIssue("NOT_PLANAR", issueMessages.notPlanar(name, n1 - n0), name));
  }

  const flat = points.map((p) => ({ a: alongZ ? p.x : p.z, y: p.y }));
  const [a0, a1] = range(flat.map((q) => q.a));
  const [y0, y1] = range(flat.map((q) => q.y));
  const near = (v: number, edge: number) => Math.abs(v - edge) <= SHAPE_TOLERANCE_MM;
  // A flat face with vertices inside (loop cuts) is still a rectangle: what makes it one is a
  // vertex at each of the four corners of its bounding box (and, below, a real width and height).
  const hasCorner = (a: number, y: number) => flat.some((q) => near(q.a, a) && near(q.y, y));
  const cornered = hasCorner(a0, y0) && hasCorner(a0, y1) && hasCorner(a1, y0) && hasCorner(a1, y1);
  const height = y1 - y0;
  const [minH, maxH] = heightRangeMm;
  // sizes in metres read as millimetres are a units problem, whatever the face looks like
  if (cornered && (height < minH || height > maxH)) {
    return fail(modelIssue("BAD_UNITS", issueMessages.badUnits(name, height, heightRangeMm), name));
  }
  if (!cornered || a1 - a0 <= SHAPE_TOLERANCE_MM || height <= SHAPE_TOLERANCE_MM) {
    return fail(
      modelIssue("NOT_RECTANGULAR", issueMessages.notRectangular(name, SHAPE_TOLERANCE_MM), name),
    );
  }
  return {
    shape: {
      kind: "face",
      widthMm: round2(a1 - a0),
      heightMm: round2(height),
      bottomYMm: round2(y0),
      offsetMm: round2((n0 + n1) / 2),
      centreMm: round2((a0 + a1) / 2),
    },
    issue: null,
  };
}

/** Each wall measured on its own, in the usual order. */
export function measureWalls(
  walls: WallInputs,
  heightRangeMm: readonly [number, number],
): { shapes: WallShapes; issues: ModelIssue[] } {
  const shapes: WallShapes = {};
  const issues: ModelIssue[] = [];
  for (const code of WALL_CODES) {
    const wall = walls[code];
    if (!wall) continue;
    const { shape, issue } = measureFace(code, wall, heightRangeMm);
    shapes[code] = shape;
    if (issue) issues.push(issue);
    if (shape && mostlyInward(wall.points, wall.triangles, () => OUTWARD[code])) {
      issues.push(modelIssue("FACES_INWARD", issueMessages.facesInward(wall.name), wall.name));
    }
  }
  return { shapes, issues };
}

/** The front looks towards +z; BACK is only checked when FRONT is absent. */
export function frontIssues(walls: WallInputs, shapes: WallShapes): ModelIssue[] {
  const turned = (code: WallCode) => {
    const name = walls[code]?.name ?? `print:${code}`;
    return [modelIssue("NOT_FACING_FRONT", issueMessages.notFacingFront(name), name)];
  };
  if (shapes.FRONT) return shapes.FRONT.offsetMm <= 0 ? turned("FRONT") : [];
  return shapes.BACK && shapes.BACK.offsetMm >= 0 ? turned("BACK") : [];
}
