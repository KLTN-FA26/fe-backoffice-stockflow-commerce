/**
 * The lid of a box: a node named exactly `lid` whose origin lies on the hinge (the top edge of the back wall) and which
 * is not turned while the box is closed. Everything that moves with the lid, `print:TOP` first, hangs below it, so a
 * viewer opens the box by turning that one node about its X axis. A file without it prints the same: it only cannot be
 * opened.
 */
import { MathUtils, type Object3D, Quaternion, Vector3 } from "three";

import { MODEL3D_MEASURE_DETAILS as DETAILS } from "@/constants/labels-model3d";
import { MODEL3D_LIMITS } from "@/constants/numbers";

import { authorName } from "./find-print-meshes";
import { issueMessages, type ModelIssue, modelIssue } from "./issues";

import type { BoxModel } from "./model-types";

const LID_NAME = "lid";
const { lidShapeToleranceMm: HINGE_TOLERANCE_MM, lidTurnToleranceDeg: TURN_TOLERANCE_DEG } =
  MODEL3D_LIMITS;

/** The outermost node named `lid`, or `null` for a file whose box does not open. */
export function findLid(root: Object3D): Object3D | null {
  if (authorName(root) === LID_NAME) return root;
  for (const child of root.children) {
    const found = findLid(child);
    if (found) return found;
  }
  return null;
}

/** Whether `object` is `ancestor` or hangs under it, and so moves with it. */
export function isBelow(object: Object3D, ancestor: Object3D): boolean {
  for (let at: Object3D | null = object; at; at = at.parent) if (at === ancestor) return true;
  return false;
}

/** What keeps the lid from opening as it should. None of it blocks a save: the artwork is not affected. */
export function lidIssues(root: Object3D, model: BoxModel, top: Object3D | null): ModelIssue[] {
  const lid = findLid(root);
  if (!lid) return [modelIssue("LID_MISSING", issueMessages.lidMissing())];

  const issues: ModelIssue[] = [];
  if (top && !isBelow(top, lid)) {
    issues.push(modelIssue("LID_WITHOUT_TOP", issueMessages.lidWithoutTop(), LID_NAME));
  }
  const faults: string[] = [];
  // Where along the hinge the origin sits does not matter: turning about X, it stays on the same line.
  const { y, z } = new Vector3().setFromMatrixPosition(lid.matrixWorld);
  const [hingeY, hingeZ] = [model.heightMm, -model.depthMm / 2];
  if (Math.max(Math.abs(y - hingeY), Math.abs(z - hingeZ)) > HINGE_TOLERANCE_MM) {
    faults.push(DETAILS.hingeAt(y, z, hingeY, hingeZ));
  }
  const turn = lid.getWorldQuaternion(new Quaternion()).angleTo(new Quaternion());
  const turnDeg = MathUtils.radToDeg(turn);
  if (turnDeg > TURN_TOLERANCE_DEG) faults.push(DETAILS.lidTurned(turnDeg));
  if (faults.length > 0) {
    issues.push(
      modelIssue("LID_HINGE_OFF", issueMessages.lidHingeOff(faults.join("; ")), LID_NAME),
    );
  }
  return issues;
}
