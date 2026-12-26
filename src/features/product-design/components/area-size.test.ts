import { describe, expect, it } from "vitest";

import { areaSizeOf } from "./area-size";

import type { BagModel, BoxModel, CupModel } from "../model3d/model-types";

// CF-01 (owner decision 2026-12-21): a tapered cup's "rộng × cao" is the fan's box; the band itself is said beside it.

const tapered: CupModel = {
  kind: "parametric-cup",
  topDiameterMm: 90,
  bottomDiameterMm: 60,
  heightMm: 110,
  rimMm: 3,
  bandTopOffsetMm: 6,
  bandBottomOffsetMm: 8,
  material: "paper-white",
};
const straight: CupModel = { ...tapered, bottomDiameterMm: 90 };
const bag: BagModel = {
  kind: "parametric-bag",
  widthMm: 200,
  gussetMm: 100,
  heightMm: 250,
  topFoldMm: 0,
  bottomMarginMm: 0,
  material: "kraft-brown",
};

const box: BoxModel = {
  kind: "parametric-box",
  widthMm: 200,
  depthMm: 150,
  heightMm: 80,
  material: "kraft-white",
};

const body = { code: "BODY", widthMm: 289.94, heightMm: 115.62 };

describe("areaSizeOf", () => {
  it("names a tapered body's fan box, and the band's height and its lengths round the cup at top and bottom", () => {
    // The wall: slant √(110² + 15²); the band starts 6 mm below the rim and stops 8 mm above the base.
    const slant = Math.hypot(110, 15);
    const radiusAt = (v: number) => 45 - (15 * v) / slant;
    const mm = (n: number) => `${n.toFixed(1).replace(".", ",")} mm`;
    const { text, tapered: long } = areaSizeOf(body, tapered);
    expect(long).toBe(true);
    expect(text).toBe(
      `khổ khuôn (khung bao hình quạt) 289,9 mm × 115,6 mm · dải in cao ${mm(slant - 14)} · ` +
        `chu vi trên ${mm(2 * Math.PI * radiusAt(6))} / dưới ${mm(2 * Math.PI * radiusAt(slant - 8))}`,
    );
  });

  it("keeps rộng × cao where the frame is the area: a straight cup, a bag or box face, an old config", () => {
    expect(areaSizeOf(body, straight)).toEqual({ text: "289,9 mm × 115,6 mm", tapered: false });
    expect(areaSizeOf({ code: "FRONT", widthMm: 200, heightMm: 248.5 }, bag).text).toBe(
      "200,0 mm × 248,5 mm",
    );
    expect(areaSizeOf({ code: "TOP", widthMm: 200, heightMm: 150 }, box)).toEqual({
      text: "200,0 mm × 150,0 mm",
      tapered: false,
    });
    expect(areaSizeOf(body, null).tapered).toBe(false);
  });
});
