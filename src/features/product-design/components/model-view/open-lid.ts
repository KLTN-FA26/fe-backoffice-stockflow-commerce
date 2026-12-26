/**
 * Opens the lid of a loaded box, and gives the function that closes it again. The lid is a node of the loaded tree, which
 * belongs to `use-glb-reading.ts`: only the lid's own turn changes, and closing puts it back as the file has it. The
 * grids lie beside that tree in world space (`print-view.ts`), so the ones on parts that move with the lid are turned the
 * same way here; closing leaves them, because the view is made again on the closed box.
 */
import { MathUtils } from "three";

import { MODEL3D_VIEW as VIEW } from "@/constants/numbers";

import { findLid, isBelow } from "../../model3d/lid";

import type { Object3D } from "three";
import type { PrintView } from "./print-view";

export function openLid(root: Object3D, view: PrintView | null): () => void {
  const lid = findLid(root);
  if (!lid) return () => {};

  root.updateMatrixWorld(true);
  const closed = lid.quaternion.clone();
  const turn = lid.matrixWorld.clone().invert();
  // Its X axis lies along the hinge: the front edge goes up and back when the angle is negative.
  lid.rotateX(-MathUtils.degToRad(VIEW.lidOpenDeg));
  lid.updateMatrixWorld(true);
  turn.premultiply(lid.matrixWorld);
  for (const { source, mesh } of view?.shown ?? []) {
    if (isBelow(source, lid)) mesh.applyMatrix4(turn);
  }

  return () => {
    lid.quaternion.copy(closed);
    lid.updateMatrixWorld(true);
  };
}
