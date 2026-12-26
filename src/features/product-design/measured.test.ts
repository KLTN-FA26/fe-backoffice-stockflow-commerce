/** The values the `.glb` determines, compared as the BE compares them (`ModelFileRules`, origin/develop d47ed4ae). */
import { describe, expect, it } from "vitest";

import { measuredChanged } from "./measured";
import {
  incompleteSurfaces,
  looseSurfaceFaults,
  sameSurfaces,
  surfaceFaultMessage,
  surfaceFaults,
} from "./surfaces";
import { BAG_BODY, BOX_BODY, CUP } from "./test-fixtures";

import type { BagModel, BoxModel } from "./model3d";

const BAG = BAG_BODY.model as BagModel;
const BOX = BOX_BODY.model as BoxModel;

describe("measuredChanged", () => {
  it("a cup: the diameters, the height and the band offsets; not seam, rim or material", () => {
    for (const key of [
      "topDiameterMm",
      "bottomDiameterMm",
      "heightMm",
      "bandTopOffsetMm",
      "bandBottomOffsetMm",
    ] as const) {
      expect(measuredChanged(CUP, { ...CUP, [key]: CUP[key] + 0.01 })).toBe(true);
    }
    expect(measuredChanged(CUP, { ...CUP, rimMm: 9, material: "kraft" })).toBe(false);
  });

  it("in hundredths of a millimetre, rounded half up like Java's Math.round", () => {
    expect(measuredChanged({ ...CUP, heightMm: 0.12 }, { ...CUP, heightMm: 0.125 })).toBe(true); // half up: 13
    expect(measuredChanged({ ...CUP, heightMm: 0.13 }, { ...CUP, heightMm: 0.125 })).toBe(false);
    expect(measuredChanged(CUP, { ...CUP, heightMm: 110.004 })).toBe(false);
    expect(measuredChanged(CUP, { ...CUP, heightMm: 110.006 })).toBe(true);
  });

  it("a bag: every figure, its top fold and bottom margin included (kltn-docs 01 §4.10, 2026-12-03)", () => {
    for (const key of ["widthMm", "gussetMm", "heightMm", "topFoldMm", "bottomMarginMm"] as const) {
      expect(measuredChanged(BAG, { ...BAG, [key]: BAG[key] + 0.01 })).toBe(true);
    }
    expect(measuredChanged(BAG, { ...BAG, material: "kraft-white" })).toBe(false);
  });

  it("a box: its three sizes; not its material", () => {
    for (const key of ["widthMm", "depthMm", "heightMm"] as const) {
      expect(measuredChanged(BOX, { ...BOX, [key]: BOX[key] + 0.01 })).toBe(true);
      expect(measuredChanged(BOX, { ...BOX, [key]: BOX[key] + 0.004 })).toBe(false);
    }
    expect(measuredChanged(BOX, { ...BOX, material: "kraft-brown" })).toBe(false);
  });

  it("another kind, or no stored model at all, is a change", () => {
    expect(measuredChanged(CUP, BAG)).toBe(true);
    // a box measured as a bag until now becomes a box: the same sizes are still another kind
    expect(measuredChanged({ ...BAG, widthMm: 200, heightMm: 80 }, BOX)).toBe(true);
    expect(measuredChanged(null, CUP)).toBe(true);
  });
});

describe("the area ↔ mesh table", () => {
  const FACES = ["FRONT", "BACK", "LEFT", "RIGHT"];

  it("loose faults (always): an unknown area, an area twice", () => {
    const faults = looseSurfaceFaults(
      ["BODY"],
      [
        { printAreaCode: "BODY", meshName: "print:BODY" },
        { printAreaCode: "BODY", meshName: "print:BODY" },
        { printAreaCode: "FRONT", meshName: "print:FRONT" },
      ],
    );
    expect(faults).toEqual([
      { kind: "duplicate", index: 1, code: "BODY" },
      { kind: "unknown", index: 2, code: "FRONT" },
    ]);
  });

  it("with a file: every area once, on print:<code> (trimmed, as the BE stores it)", () => {
    const faults = incompleteSurfaces(FACES, [
      { printAreaCode: "FRONT", meshName: " print:FRONT " },
      { printAreaCode: "BACK", meshName: "Back" },
      { printAreaCode: "LEFT", meshName: "print:LEFT" },
    ]);
    expect(faults).toEqual([
      { kind: "meshName", index: 1, code: "BACK" },
      { kind: "missing", code: "RIGHT" },
    ]);
    expect(faults.map(surfaceFaultMessage)).toEqual([
      "Mesh của vùng in BACK phải tên là print:BACK.",
      "Vùng in RIGHT chưa có mesh print:RIGHT trong file.",
    ]);
    expect(surfaceFaults(FACES, BAG_BODY.surfaces)).toEqual([]);
  });

  it("a box's table names its lid and its bottom too", () => {
    const codes = BOX_BODY.printAreas.map((area) => area.code);
    expect(surfaceFaults(codes, BOX_BODY.surfaces)).toEqual([]);
    const walls = BOX_BODY.surfaces.filter((s) => !["TOP", "BOTTOM"].includes(s.printAreaCode));
    expect(incompleteSurfaces(codes, walls).map(surfaceFaultMessage)).toEqual([
      "Vùng in TOP chưa có mesh print:TOP trong file.",
      "Vùng in BOTTOM chưa có mesh print:BOTTOM trong file.",
    ]);
  });

  it("sameSurfaces: the same pairs in any order", () => {
    expect(sameSurfaces(BAG_BODY.surfaces, [...BAG_BODY.surfaces].reverse())).toBe(true);
    expect(sameSurfaces(BAG_BODY.surfaces, BAG_BODY.surfaces.slice(1))).toBe(false);
    expect(
      sameSurfaces(
        [{ printAreaCode: "BODY", meshName: "print:BODY" }],
        [{ printAreaCode: "BODY", meshName: "print:BODY2" }],
      ),
    ).toBe(false);
  });
});
