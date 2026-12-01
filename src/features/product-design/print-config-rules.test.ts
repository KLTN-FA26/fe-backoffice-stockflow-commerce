/**
 * BE `PrintConfigRules` (origin/develop 3672ffb7) as the screen checks them before a save, at their limits: the value
 * the BE takes passes, the next hundredth is refused, on the field the BE names.
 */
import { describe, expect, it } from "vitest";

import { geometryFaults, measuredFaults } from "./print-config-rules";
import { BAG_BODY, CUP } from "./test-fixtures";

import type { BagModel, CupModel } from "./model3d";
import type { GeometryInput } from "./print-config-rules";

const BAG = BAG_BODY.model as BagModel;
const typed = (d: Partial<GeometryInput> = {}): GeometryInput => ({ topFoldMm: 30, ...d });
const fieldsOf = (model: CupModel | BagModel, d: Partial<GeometryInput>) =>
  geometryFaults(model, typed(d)).map((fault) => fault.field);
const keysOf = (model: CupModel | BagModel) => measuredFaults(model).map((fault) => fault.key);

/** A cup almost flat (a dish): its unrolled band nearly closes a full turn, its apex is close to the base. */
const DISH: CupModel = {
  ...CUP,
  topDiameterMm: 200,
  bottomDiameterMm: 20,
  heightMm: 10,
  bandTopOffsetMm: 0,
  bandBottomOffsetMm: 0,
};
/** A straight wall: unrolled as a rectangle (BE `CupGeometry.isCylindrical`). */
const STRAIGHT: CupModel = {
  ...CUP,
  topDiameterMm: 80,
  bottomDiameterMm: 80,
  heightMm: 100,
  bandTopOffsetMm: 5,
  bandBottomOffsetMm: 5,
};

describe("measuredFaults: the figures read from the file (BE requireCup / requireBag)", () => {
  it("the sample cup and bag pass", () => {
    expect(measuredFaults(CUP)).toEqual([]);
    expect(measuredFaults(BAG)).toEqual([]);
  });

  it.each([
    ["topDiameterMm", 2000, 2000.01],
    ["heightMm", 2000, 2000.01],
  ] as const)("a cup's %s is at most 2000 mm (Range)", (key, ok, refused) => {
    expect(keysOf({ ...CUP, [key]: ok })).toEqual([]);
    expect(keysOf({ ...CUP, [key]: refused })).toEqual([key]);
  });

  it("a cup's sizes are more than 0 (requirePositive)", () => {
    expect(keysOf({ ...CUP, heightMm: 0 })).toEqual(["heightMm"]);
  });

  it("a band offset is 0 to 2000 mm (requireNonNegative)", () => {
    expect(keysOf({ ...CUP, bandTopOffsetMm: 0 })).toEqual([]);
    expect(keysOf({ ...CUP, bandTopOffsetMm: -0.01 })).toEqual(["bandTopOffsetMm"]);
    expect(keysOf({ ...CUP, bandBottomOffsetMm: 2000.01 })).toEqual(["bandBottomOffsetMm"]);
  });

  it("a cup's diameters and height are at least 10 mm (MIN_CUP_DIAMETER_MM)", () => {
    expect(keysOf({ ...CUP, bottomDiameterMm: 10 })).toEqual([]);
    expect(keysOf({ ...CUP, bottomDiameterMm: 9.99 })).toEqual(["bottomDiameterMm"]);
    expect(keysOf({ ...CUP, heightMm: 9.99 })).toEqual(["heightMm"]);
    expect(measuredFaults({ ...CUP, heightMm: 9.99 })[0]?.message).toContain("nhỏ hơn 10 mm");
  });

  it("a cup's base is not wider than its rim (BaseWiderThanRim)", () => {
    expect(keysOf({ ...CUP, bottomDiameterMm: 90 })).toEqual([]);
    expect(keysOf({ ...CUP, bottomDiameterMm: 90.01 })).toEqual(["bottomDiameterMm"]);
    expect(measuredFaults({ ...CUP, bottomDiameterMm: 90.01 })[0]?.message).toContain(
      "rộng hơn miệng",
    );
  });

  it("the unprinted offsets leave a band (NoBand: offsets < slant 111.018 mm)", () => {
    expect(keysOf({ ...CUP, bandTopOffsetMm: 55.5, bandBottomOffsetMm: 55.5 })).toEqual([]);
    const none = { ...CUP, bandTopOffsetMm: 55.51, bandBottomOffsetMm: 55.51 };
    expect(keysOf(none)).toEqual(["bandTopOffsetMm"]);
    expect(measuredFaults(none)[0]?.message).toContain("không còn dải để in");
  });

  it("a bag's width and gusset are more than 0 and at most 2000 mm", () => {
    expect(keysOf({ ...BAG, widthMm: 2000 })).toEqual([]);
    expect(keysOf({ ...BAG, widthMm: 2000.01 })).toEqual(["widthMm"]);
    expect(keysOf({ ...BAG, gussetMm: 0 })).toEqual(["gussetMm"]);
  });
});

describe("geometryFaults: a cup (BE cupAreas)", () => {
  // Owner decision 2026-12-01 (kltn-docs 01 §4.10): no seam, bleed or safe margin, so no SeamOverlaps,
  // BleedPastCentre or NoSafeArea — a cup has no typed value the BE checks against its geometry.
  it("any cup the BE takes for its own figures passes: a dish, a straight wall, the sample", () => {
    for (const model of [CUP, DISH, STRAIGHT]) expect(geometryFaults(model, typed())).toEqual([]);
  });
});

describe("geometryFaults: a bag (BE bagAreas)", () => {
  it("the sent height, face plus fold, is at most 2000 mm (requirePositive)", () => {
    expect(fieldsOf(BAG, { topFoldMm: 1720 })).toEqual([]);
    expect(fieldsOf(BAG, { topFoldMm: 1720.01 })).toEqual(["topFoldMm"]);
    expect(geometryFaults(BAG, typed({ topFoldMm: 1800 }))[0]?.message).toBe(
      "Gập miệng tối đa 1.720,00 mm: mặt túi cộng gập miệng không được quá 2000 mm.",
    );
  });

  it("nothing is checked on a bag the BE refuses for its own figures", () => {
    expect(geometryFaults({ ...BAG, widthMm: 0 }, typed({ topFoldMm: 5000 }))).toEqual([]);
  });
});
