/**
 * BE `PrintConfigRules` (origin/develop 3672ffb7) as the screen checks them before a save, at their limits: the value
 * the BE takes passes, the next hundredth is refused, on the field the BE names.
 */
import { describe, expect, it } from "vitest";

import { measuredFaults } from "./print-config-rules";
import { BAG_BODY, BOX_BODY, CUP } from "./test-fixtures";

import type { BagModel, BoxModel, CupModel, MeasuredModel } from "./model3d";

const BAG = BAG_BODY.model as BagModel;
const BOX = BOX_BODY.model as BoxModel;
const keysOf = (model: MeasuredModel) => measuredFaults(model).map((fault) => fault.key);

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
  it("the sample cup, bag and box pass", () => {
    expect(measuredFaults(CUP)).toEqual([]);
    expect(measuredFaults(BAG)).toEqual([]);
    expect(measuredFaults(BOX)).toEqual([]);
  });

  it.each(["widthMm", "depthMm", "heightMm"] as const)(
    "a box's %s is more than 0 and at most 2000 mm",
    (key) => {
      expect(keysOf({ ...BOX, [key]: 2000 })).toEqual([]);
      expect(keysOf({ ...BOX, [key]: 2000.01 })).toEqual([key]);
      expect(keysOf({ ...BOX, [key]: 0 })).toEqual([key]);
    },
  );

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

  // kltn-docs 01 §4.10 (2026-12-03): the top fold and bottom margin are measured on the file, like a cup's bands
  it("a bag's bands are 0 to 2000 mm and leave a height to print (NoPrintedHeight)", () => {
    expect(keysOf({ ...BAG, bottomMarginMm: -0.01 })).toEqual(["bottomMarginMm"]);
    expect(keysOf({ ...BAG, topFoldMm: BAG.heightMm - 10, bottomMarginMm: 9.99 })).toEqual([]);
    expect(keysOf({ ...BAG, topFoldMm: BAG.heightMm - 10, bottomMarginMm: 10 })).toEqual([
      "topFoldMm",
    ]);
  });

  it("a cup's dish and straight wall pass", () => {
    for (const model of [DISH, STRAIGHT]) expect(measuredFaults(model)).toEqual([]);
  });
});
