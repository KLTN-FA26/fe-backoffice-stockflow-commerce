/** The camera start and the "turn to" targets, as numbers, for the real sample cup (front +Z, seam at the back −Z). */
import { readFileSync } from "node:fs";
import path from "node:path";

import { Box3, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { MODEL3D_VIEW } from "@/constants/numbers";

import { findPrintObjects } from "../../model3d/find-print-meshes";
import { loadGlb } from "../../model3d/load";
import { printGeometry } from "../../model3d/print-uv";
import { uvToSurfacePoint } from "../../model3d/test-support/cup-body-geometry";
import { cup12oz, cupBody } from "../../model3d/test-support/fixtures";
import {
  boxBounds,
  cameraPositionFor,
  designViewTargets,
  fieldOfView,
  framingOf,
  OPEN_BOX_DIRECTION,
  startPosition,
  viewTargets,
} from "./camera-views";

import type { Group } from "three";
import type { Framing } from "./camera-views";

async function sampleCup(): Promise<Group> {
  const file = readFileSync(path.resolve(process.cwd(), "public/mock/models/sample-cup-12oz.glb"));
  // A buffer made in this window: the loader tells bytes from text by its own `ArrayBuffer`.
  const bytes = new ArrayBuffer(file.byteLength);
  new Uint8Array(bytes).set(file);
  const root = await loadGlb(bytes);
  root.updateMatrixWorld(true);
  return root;
}
const sampleBox = async () => new Box3().setFromObject(await sampleCup());

describe("framing on the sample's real bounding box", () => {
  it("is centred on the box and sized by its half diagonal", async () => {
    const box = await sampleBox();
    const centre = box.getCenter(new Vector3());
    const framing = framingOf(box);
    expect(box.max.y).toBeCloseTo(110, 0);
    expect(framing.centre[0]).toBeCloseTo(centre.x, 6);
    expect(framing.centre[1]).toBeCloseTo(centre.y, 6);
    expect(framing.centre[2]).toBeCloseTo(centre.z, 6);
    expect(framing.radius).toBeCloseTo(box.getSize(new Vector3()).length() / 2, 6);
    expect(framing.distance).toBeGreaterThan(framing.radius);
  });

  it("opens the field in a narrow frame only as far as the product asks for", () => {
    const frame = (x: number, y: number, z: number) =>
      framingOf({ min: { x: -x / 2, y: 0, z: -z / 2 }, max: { x: x / 2, y, z: z / 2 } });
    const NARROW = 294 / 448;
    const cakeBox = frame(200, 80, 150);
    // As wide as the product turned about its axis, with the margin, at the distance the camera stands at.
    const seenAcross = (framing: Framing, aspect: number) =>
      Math.sin(Math.atan(Math.tan((fieldOfView(framing, aspect) * Math.PI) / 360) * aspect)) *
      framing.distance;
    expect(fieldOfView(cakeBox, 1.6)).toBe(MODEL3D_VIEW.fovDeg);
    expect(seenAcross(cakeBox, NARROW)).toBeCloseTo(125 * MODEL3D_VIEW.framingMargin, 6);
    expect(fieldOfView(frame(90, 137, 90), NARROW)).toBeCloseTo(MODEL3D_VIEW.fovDeg, 0);
    expect(fieldOfView(cakeBox, Number.NaN)).toBe(MODEL3D_VIEW.fovDeg);
  });

  it("starts on +Z of the centre, a little above it, at the framing distance", async () => {
    const framing = framingOf(await sampleBox());
    const [x, y, z] = startPosition(framing);
    expect(x).toBeCloseTo(framing.centre[0], 6);
    expect(z).toBeGreaterThan(framing.centre[2]);
    expect(y).toBeGreaterThan(framing.centre[1]);
    const away = new Vector3(x - framing.centre[0], y - framing.centre[1], z - framing.centre[2]);
    expect(away.length()).toBeCloseTo(framing.distance, 6);
  });

  it("turns to the back of the cup on −Z of the centre, at the same distance", async () => {
    const framing = framingOf(await sampleBox());
    const back = viewTargets("cup", ["BODY"]).find((target) => target.id === "BODY-back");
    if (!back) throw new Error("no back view");
    const [x, , z] = cameraPositionFor(framing, back.direction);
    expect(x).toBeCloseTo(framing.centre[0], 6);
    expect(z).toBeLessThan(framing.centre[2]);
    expect(framing.centre[2] - z).toBeGreaterThan(framing.distance * 0.9);
  });
});

describe("viewTargets", () => {
  it("gives a cup a front and a back view, front first", () => {
    expect(viewTargets("cup", ["BODY"]).map((target) => target.id)).toEqual([
      "BODY-front",
      "BODY-back",
    ]);
  });

  it("gives a bag one view for each face it has, looking at that face from outside", () => {
    const targets = viewTargets("bag", ["FRONT", "RIGHT", "BACK", "LEFT"]);
    const toward = Object.fromEntries(targets.map((t) => [t.id, t.direction]));
    expect(toward.FRONT?.[2]).toBeGreaterThan(0.9);
    expect(toward.BACK?.[2]).toBeLessThan(-0.9);
    expect(toward.RIGHT?.[0]).toBeGreaterThan(0.9);
    expect(toward.LEFT?.[0]).toBeLessThan(-0.9);
  });

  it("skips the faces a bag does not have, and every label is in words", () => {
    const targets = viewTargets("bag", ["FRONT"]);
    expect(targets.map((t) => t.id)).toEqual(["FRONT"]);
    expect(targets[0]?.label).toBe("Xoay tới mặt trước");
  });
});

describe("viewTargets of a box", () => {
  const SIX = ["TOP", "FRONT", "BACK", "LEFT", "RIGHT", "BOTTOM"] as const;

  it("gives each of the six faces a view from the side it looks to, in the box's own words", () => {
    const targets = viewTargets("box", SIX);
    const toward = Object.fromEntries(targets.map((t) => [t.label, t.direction]));
    expect(toward["Xoay tới mặt trước"]?.[2]).toBeGreaterThan(0.9);
    expect(toward["Xoay tới mặt sau"]?.[2]).toBeLessThan(-0.9);
    expect(toward["Xoay tới mặt phải"]?.[0]).toBeGreaterThan(0.9);
    expect(toward["Xoay tới mặt trái"]?.[0]).toBeLessThan(-0.9);
    expect(toward["Xoay tới mặt nắp"]?.[1]).toBeGreaterThan(0.9);
    expect(toward["Xoay tới mặt đáy"]?.[1]).toBeLessThan(-0.9);
    expect(targets).toHaveLength(6);
  });

  it("looks at the lid and at the base from the front, never straight along the up axis", () => {
    for (const { id, direction } of viewTargets("box", ["TOP", "BOTTOM"])) {
      expect(direction[0], id).toBeCloseTo(0, 9);
      expect(direction[2], id).toBeGreaterThan(0.1);
      expect(Math.hypot(...direction), id).toBeCloseTo(1, 9);
    }
  });
});

describe("the bounds of a box", () => {
  const box = { widthMm: 200, depthMm: 150, heightMm: 80 };

  it("closed: its outside measures, standing on Y 0", () => {
    expect(boxBounds(box, false)).toEqual({
      min: { x: -100, y: 0, z: -75 },
      max: { x: 100, y: 80, z: 75 },
    });
  });

  it("open: the lid's front edge stands above the back wall and a little behind it", () => {
    const { min, max } = boxBounds(box, true);
    const turn = (110 * Math.PI) / 180;
    expect(max.y).toBeCloseTo(80 + 150 * Math.sin(turn), 6);
    expect(min.z).toBeCloseTo(-75 + 150 * Math.cos(turn), 6);
    expect([min.x, max.x, min.y, max.z]).toEqual([-100, 100, 0, 75]);
  });

  it("the camera stands further off for the open box, and high enough to look into it", () => {
    const [closed, open] = [framingOf(boxBounds(box, false)), framingOf(boxBounds(box, true))];
    expect(open.distance).toBeGreaterThan(closed.distance);
    const [, y, z] = cameraPositionFor(open, OPEN_BOX_DIRECTION);
    // above the walls, and in front of them
    expect(y).toBeGreaterThan(box.heightMm);
    expect(z).toBeGreaterThan(box.depthMm / 2);
  });
});

describe("designViewTargets: the sides a customer's design is looked at from", () => {
  const seen = (...args: Parameters<typeof designViewTargets>) =>
    designViewTargets(...args).map(({ label, direction: [x, , z] }) => [
      label,
      Math.sign(Math.round(x)),
      Math.sign(Math.round(z)),
    ]);

  it("a cup, all round: its right side is on the viewer's right when seen from the front", () => {
    expect(seen("cup", ["BODY"])).toEqual([
      ["Trước", 0, 1],
      ["Phải", 1, 0],
      ["Sau", 0, -1],
      ["Trái", -1, 0],
    ]);
  });

  it("a cup printed on two sides: in front of its first print, a quarter round from the seam", () => {
    expect(seen("cup", ["BODY"], "TWO_SIDES")).toEqual([
      ["Trước", -1, 0],
      ["Phải", 0, 1],
      ["Sau", 1, 0],
      ["Trái", 0, -1],
    ]);
    expect(seen("cup", ["BODY"], "FULL_WRAP")[0]).toEqual(["Trước", 0, 1]);
    const [front] = designViewTargets("cup", ["BODY"], "TWO_SIDES");
    const framing = { centre: [0, 50, 0], radius: 60, reach: 40, distance: 300 } as Framing;
    const [x, , z] = startPosition(framing, front?.direction);
    expect(x).toBeLessThan(-200);
    expect(z).toBeCloseTo(0);
  });

  it("the front and back of a cup printed on two sides are where its first and second print land", async () => {
    // The storefront centres the two print frames ("Mặt trước", "Mặt sau") at ¼ and ¾ of the band from the seam.
    const mesh = findPrintObjects(await sampleCup())[0]?.mesh;
    const { model } = cup12oz;
    if (!mesh || model.kind !== "parametric-cup") throw new Error("no print:BODY of a cup");
    const geometry = printGeometry(mesh, { code: "BODY", surface: cupBody }, model);
    const [position, uv] = [geometry.getAttribute("position"), geometry.getAttribute("uv")];
    const [u0, u1] = cupBody.uRange;
    const sideAt = (fraction: number) => {
      const middle = new Vector3();
      for (let i = 0; i < position.count; i++) {
        const { u } = uvToSurfacePoint(cupBody, [uv.getX(i), uv.getY(i)]);
        if (Math.abs((u - u0) / (u1 - u0) - fraction) < 0.05)
          middle.add(new Vector3(position.getX(i), 0, position.getZ(i)));
      }
      return middle.normalize();
    };
    const [front, , back] = designViewTargets("cup", ["BODY"], "TWO_SIDES");
    for (const [view, fraction] of [
      [front, 0.25],
      [back, 0.75],
    ] as const) {
      const [x, , z] = view?.direction ?? [0, 0, 0];
      expect(new Vector3(x, 0, z).normalize().dot(sideAt(fraction))).toBeGreaterThan(0.99);
    }
  });

  it("a bag has only the faces it prints, on two sides as on one", () => {
    expect(seen("bag", ["FRONT", "BACK"], "TWO_SIDES")[0]).toEqual(["Trước", 0, 1]);
    expect(seen("bag", ["FRONT", "BACK"])).toEqual([
      ["Trước", 0, 1],
      ["Sau", 0, -1],
    ]);
  });
});
