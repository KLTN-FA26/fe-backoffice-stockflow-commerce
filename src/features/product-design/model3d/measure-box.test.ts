// @vitest-environment node
/** A box with a lid, measured from hand-built trees: outside figures, closed, front on +Z, standing on Y 0. */
import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial, type Object3D } from "three";
import { describe, expect, it } from "vitest";

import { measureModel } from "./measure";
import { BOX_CODES, WALL_CODES } from "./measure-types";
import { boxModelSchema } from "./model-types";
import { boxCorners, boxTree, objectOf, type BoxTreeOptions } from "./test-support/box-tree";

const SIZE = { w: 200, d: 150, h: 80 };
const MATERIALS = {
  cup: ["paper-white"],
  bag: ["kraft-brown", "kraft-white"],
  box: ["kraft-white"],
};
const measureTree = (root: Object3D) => measureModel(root, { materials: MATERIALS });
const measure = (options: BoxTreeOptions = {}, size = SIZE) => measureTree(boxTree(size, options));
const codes = (result: ReturnType<typeof measureModel>) => result.issues.map((i) => i.code);
const shapeOf = (result: ReturnType<typeof measureModel>, code: string) =>
  result.printMeshes.find((part) => part.printAreaCode === code)?.shape;

/** The lid's corners `playMm` smaller than the box each way, its middle `shift` away from the box's. */
function lidCorners(playMm: number, { x = 0, y = 0, z = 0 } = {}) {
  const { TOP } = boxCorners({ w: SIZE.w - playMm, d: SIZE.d - playMm, h: SIZE.h });
  return TOP.map(([cx, cy, cz]) => [cx + x, cy + y, cz + z] as const);
}

describe("measureModel: a box with a lid", () => {
  it("reads the outside width, depth and height, the stock, and says nothing about a good file", () => {
    const result = measure();
    expect(result.issues).toEqual([]);
    expect(result.kind).toBe("box");
    expect(result.model).toEqual({
      kind: "parametric-box",
      widthMm: 200,
      depthMm: 150,
      heightMm: 80,
      material: "kraft-white",
    });
    expect(boxModelSchema.safeParse(result.model).success).toBe(true);
    expect(result.printMeshes.map((part) => part.printAreaCode).sort()).toEqual(
      [...BOX_CODES].sort(),
    );
  });

  it("measures the lid and the base as level panels, the walls as upright faces", () => {
    const result = measure();
    expect(shapeOf(result, "TOP")).toEqual({
      kind: "panel",
      widthMm: 200,
      depthMm: 150,
      yMm: 80,
      centreXMm: 0,
      centreZMm: 0,
    });
    expect(shapeOf(result, "BOTTOM")).toMatchObject({ kind: "panel", yMm: 0 });
    expect(shapeOf(result, "LEFT")).toMatchObject({ kind: "face", widthMm: 150, heightMm: 80 });
  });

  it("four walls alone are a bag still; one lid or one base makes the file a box", () => {
    expect(measure({ faces: WALL_CODES, stock: "stock:kraft-brown" }).kind).toBe("bag");
    expect(measure({ faces: [...WALL_CODES, "BOTTOM"] }).kind).toBe("box");
    expect(measure({ faces: [...WALL_CODES, "TOP"] }).kind).toBe("box");
  });

  it("takes the height from the walls, not from a lid lying a little above them", () => {
    const result = measure({ corners: { TOP: lidCorners(0, { y: 1.6 }) } });
    expect(result.model).toMatchObject({ heightMm: 80 });
    expect(shapeOf(result, "TOP")).toMatchObject({ yMm: 81.6 });
  });

  it("a lid of loose card may give a little; the base has to be flat", () => {
    const bent = (code: "TOP" | "BOTTOM", byMm: number) =>
      boxCorners(SIZE)[code].map(([x, y, z], i) => [x, y + (i === 0 ? byMm : 0), z] as const);
    expect(codes(measure({ corners: { TOP: bent("TOP", 2) } }))).toEqual([]);
    const curled = measure({ corners: { TOP: bent("TOP", 4) } });
    expect(codes(curled)).toEqual(["NOT_PLANAR"]);
    expect(curled.issues[0]?.message).toMatch(/print:TOP không nằm ngang.*4.*cho phép 3 mm/);
    expect(curled.model).toBeNull();
    const rocking = measure({ corners: { BOTTOM: bent("BOTTOM", 1) } });
    expect(codes(rocking)).toEqual(["NOT_PLANAR"]);
    expect(rocking.issues[0]?.message).toMatch(/print:BOTTOM.*cho phép 0,5 mm/);
  });

  it("a face that is not a rectangle is refused, whichever way it lies", () => {
    const [a, b, c] = boxCorners(SIZE).BOTTOM;
    if (!a || !b || !c) throw new Error("a face has four corners");
    const result = measure({ corners: { BOTTOM: [a, b, c, [40, 0, 20]] } });
    expect(codes(result)).toEqual(["NOT_RECTANGULAR"]);
    expect(result.model).toBeNull();
  });

  it("tells a panel wound the wrong way round, and keeps the figures", () => {
    const upsideDown = [...boxCorners(SIZE).TOP].reverse();
    const result = measure({ corners: { TOP: upsideDown } });
    expect(result.issues).toMatchObject([
      { code: "FACES_INWARD", level: "warning", meshName: "print:TOP" },
    ]);
    expect(result.model).toMatchObject({ widthMm: 200 });
  });

  it("without a wall across or a wall at the side there is no box to size, and it says which faces a box has", () => {
    const result = measure({ faces: ["TOP", "BOTTOM", "FRONT", "BACK"] });
    expect(result.kind).toBe("box");
    expect(result.model).toBeNull();
    expect(result.issues).toMatchObject([{ code: "BOX_MODEL_INCOMPLETE", level: "warning" }]);
    expect(result.issues[0]?.message).toMatch(/sáu mặt/);
    // each face is measured all the same
    expect(shapeOf(result, "FRONT")).toMatchObject({ widthMm: 200 });
  });

  it("a file in metres is told once for each wall, not again for a lid the size of a pinhead", () => {
    const result = measure({}, { w: 0.2, d: 0.15, h: 0.08 });
    expect(new Set(codes(result))).toEqual(new Set(["BAD_UNITS"]));
    expect(result.issues.map((i) => i.meshName).sort()).toEqual(
      WALL_CODES.map((code) => `print:${code}`).sort(),
    );
  });

  it("takes a material of the box's own list only", () => {
    const result = measure({ stock: "stock:kraft-brown" });
    expect(new Set(codes(result))).toEqual(new Set(["MATERIAL_UNKNOWN"]));
    expect(result.model).toBeNull();
  });

  it("a cup body among the faces is two products in one file", () => {
    const root = boxTree(SIZE);
    const body = new Mesh(new BufferGeometry(), new MeshBasicMaterial());
    body.geometry.setAttribute("position", new BufferAttribute(new Float32Array(9), 3));
    body.name = "print:BODY";
    root.add(body);
    expect(codes(measureTree(root))).toContain("MIXED_KINDS");
  });
});

describe("measureModel: the lid of a box", () => {
  /** A box whose `lid` node was moved or turned while the printed lid stays where it was. */
  function treeWithLid(change: (lid: Object3D) => void, under = true) {
    const root = boxTree(SIZE);
    const [lid, top] = [objectOf(root, "lid"), objectOf(root, "print:TOP")];
    root.attach(top);
    change(lid);
    root.updateMatrixWorld(true);
    if (under) lid.attach(top);
    return root;
  }

  it("a file without the node still saves, with a warning that the box cannot be opened", () => {
    const result = measure({ hinge: null });
    expect(result.issues).toMatchObject([{ code: "LID_MISSING", level: "warning" }]);
    expect(result.model).not.toBeNull();
  });

  it("a printed lid that does not hang under the node would stay behind", () => {
    const result = measureTree(treeWithLid(() => {}, false));
    expect(result.issues).toMatchObject([{ code: "LID_WITHOUT_TOP", level: "warning" }]);
    expect(result.model).not.toBeNull();
  });

  it("says where the node is and where the hinge is", () => {
    const result = measureTree(treeWithLid((lid) => lid.position.set(0, 0, 0)));
    expect(result.issues).toMatchObject([{ code: "LID_HINGE_OFF", level: "warning" }]);
    expect(result.issues[0]?.message).toMatch(/Y = 0.*Z = 0.*cần ở Y = 80.*Z = -75/);
  });

  it("anywhere along the hinge is on the hinge", () => {
    expect(codes(measureTree(treeWithLid((lid) => lid.position.setX(60))))).toEqual([]);
  });

  it("a node turned in the closed file would open about a slanted line", () => {
    const result = measureTree(treeWithLid((lid) => lid.rotateY(Math.PI / 6)));
    expect(result.issues).toMatchObject([{ code: "LID_HINGE_OFF", level: "warning" }]);
    expect(result.issues[0]?.message).toMatch(/đang xoay 30°/);
  });
});
