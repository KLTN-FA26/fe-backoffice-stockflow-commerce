// Test helper, not shipped code: a six-face box built by hand, as a `.glb` file has it.
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial, Object3D } from "three";

import { BOX_CODES, type BoxCode } from "../measure-types";

/** Outside measures of the closed box: width (x), depth (z), height (y). */
export type BoxSize = { w: number; d: number; h: number };
type Corner = readonly [x: number, y: number, z: number];

/** The four corners of each face as seen from outside: top left, bottom left, bottom right, top right. */
export function boxCorners({ w, d, h }: BoxSize): Record<BoxCode, readonly Corner[]> {
  const [x, z] = [w / 2, d / 2];
  return {
    TOP: [
      [-x, h, -z],
      [-x, h, z],
      [x, h, z],
      [x, h, -z],
    ],
    FRONT: [
      [-x, h, z],
      [-x, 0, z],
      [x, 0, z],
      [x, h, z],
    ],
    BACK: [
      [x, h, -z],
      [x, 0, -z],
      [-x, 0, -z],
      [-x, h, -z],
    ],
    LEFT: [
      [-x, h, -z],
      [-x, 0, -z],
      [-x, 0, z],
      [-x, h, z],
    ],
    RIGHT: [
      [x, h, z],
      [x, 0, z],
      [x, 0, -z],
      [x, h, -z],
    ],
    BOTTOM: [
      [-x, 0, z],
      [-x, 0, -z],
      [x, 0, -z],
      [x, 0, z],
    ],
  };
}

export interface BoxTreeOptions {
  /** The faces the file has: all six unless said otherwise. */
  faces?: readonly BoxCode[];
  /** Other corners than the closed box's, for the faces a test is about. */
  corners?: Partial<Record<BoxCode, readonly Corner[]>>;
  /** Where the node `lid` stands (on the hinge by default), or `null` for a file without one. */
  hinge?: Corner | null;
  stock?: string;
}

/** The print faces of a box, `print:TOP` hanging under the node `lid`, which stands on the hinge. */
export function boxTree(
  size: BoxSize,
  { faces = BOX_CODES, corners = {}, hinge, stock = "stock:kraft-white" }: BoxTreeOptions = {},
): Group {
  const root = new Group();
  const lid = new Object3D();
  lid.name = "lid";
  lid.position.set(...(hinge ?? [0, size.h, -size.d / 2]));
  if (hinge !== null) root.add(lid);
  for (const code of faces) {
    const geometry = new BufferGeometry();
    const positions = new Float32Array((corners[code] ?? boxCorners(size)[code]).flat());
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    const mesh = new Mesh(geometry, new MeshBasicMaterial({ name: stock }));
    mesh.name = `print:${code}`;
    // `attach` keeps the face where it is while its place in the tree changes.
    root.add(mesh);
    if (code === "TOP" && hinge !== null) lid.attach(mesh);
  }
  root.updateMatrixWorld(true);
  return root;
}

/** An object of the tree by the author's name; a missing one is a broken test. */
export function objectOf(root: Object3D, name: string): Object3D {
  const found = root.getObjectByName(name);
  if (!found) throw new Error(`The tree has no ${name}`);
  return found;
}
