/** Opening a loaded box: the lid turns about its hinge, the grid on it goes along, and closing leaves no trace. */
import { Box3, Vector3 } from "three";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { templateFromModel } from "../../model3d/template-from-model";
import { boxTree, objectOf } from "../../model3d/test-support/box-tree";
import { boxBounds } from "./camera-views";
import { openLid } from "./open-lid";
import { buildPrintView, gridLayer, undoPrintView } from "./print-view";

import type { Group } from "three";
import type { BoxModel, PrintAreaCode } from "../../model3d/model-types";
import type { PrintView } from "./print-view";

const MODEL: BoxModel = {
  kind: "parametric-box",
  widthMm: 200,
  depthMm: 150,
  heightMm: 80,
  material: "kraft-white",
};
const SIZE = { w: 200, d: 150, h: 80 };
const FACES: readonly PrintAreaCode[] = ["TOP", "FRONT", "BACK", "LEFT", "RIGHT", "BOTTOM"];
const PARTS = FACES.map((printAreaCode) => ({ printAreaCode }));

let root: Group;
let view: PrintView;
const gridOf = (code: PrintAreaCode) => {
  const part = view.shown.find((shown) => shown.code === code);
  if (!part) throw new Error(`no grid on ${code}`);
  return part.mesh;
};
const boundsOf = (object: Parameters<Box3["setFromObject"]>[0]) => {
  object.updateMatrixWorld(true);
  return new Box3().setFromObject(object);
};
const near = (actual: Vector3, wanted: readonly number[]) =>
  actual.toArray().forEach((value, i) => expect(value).toBeCloseTo(wanted[i] ?? NaN, 3));

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
beforeEach(() => {
  root = boxTree(SIZE);
  view = buildPrintView({
    root,
    parts: PARTS,
    template: templateFromModel(MODEL, PARTS),
    model: MODEL,
    layer: gridLayer(() => document.createElement("canvas")),
  });
});
afterEach(() => undoPrintView(view));

describe("openLid", () => {
  it("puts a grid on each of the six faces before it opens", () => {
    expect(view.failures).toEqual([]);
    expect(view.shown.map((part) => part.code)).toEqual(FACES);
  });

  it("turns the lid up and back about the hinge, inside the bounds the camera frames", () => {
    const close = openLid(root, view);
    const { min, max } = boundsOf(objectOf(root, "print:TOP"));
    const framed = boxBounds(MODEL, true);
    // The hinge edge keeps its place, the front edge is as high and as far back as the figures say.
    near(max, [100, framed.max.y, -75]);
    near(min, [-100, 80, framed.min.z]);
    close();
  });

  it("the grid on the lid goes with it, the grids of the other faces stay", () => {
    const walls = FACES.filter((code) => code !== "TOP");
    const before = walls.map((code) => boundsOf(gridOf(code)));
    const close = openLid(root, view);
    const [grid, lid] = [boundsOf(gridOf("TOP")), boundsOf(objectOf(root, "print:TOP"))];
    near(grid.min, lid.min.toArray());
    near(grid.max, lid.max.toArray());
    walls.forEach((code, i) => expect(boundsOf(gridOf(code)).equals(before[i] ?? grid)).toBe(true));
    close();
  });

  it("opens without the grid as well", () => {
    const close = openLid(root, null);
    expect(boundsOf(objectOf(root, "print:TOP")).max.y).toBeGreaterThan(200);
    close();
  });

  it("closing puts the lid back exactly as the file has it", () => {
    const lid = objectOf(root, "lid");
    const turn = lid.quaternion.clone();
    const closed = boundsOf(objectOf(root, "print:TOP"));
    openLid(root, view)();
    expect(lid.quaternion.equals(turn)).toBe(true);
    expect(boundsOf(objectOf(root, "print:TOP")).equals(closed)).toBe(true);
  });

  it("does nothing to a file without a lid that opens", () => {
    const shut = boxTree(SIZE, { hinge: null });
    const before = boundsOf(shut);
    const close = openLid(shut, null);
    expect(boundsOf(shut).equals(before)).toBe(true);
    expect(close).not.toThrow();
  });
});
