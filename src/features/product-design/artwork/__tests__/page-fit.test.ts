/**
 * The page boxes below were read off real design files of the storefront (`print-pdf.ts`), one per kind of product and
 * per form of a cup's artwork.
 */
import { describe, expect, it } from "vitest";

import { pageFits, surfacesOfPages } from "../page-fit";

import { cup12oz } from "../../model3d/test-support/fixtures";
import { createSurfaces } from "../../model3d/surfaces";

import type { CupModel } from "../../model3d/model-types";
import type { SurfaceSource } from "../../model3d/surface-types";
import type { PageBoxMm } from "../page-fit";

const cup = (topDiameterMm: number, bottomDiameterMm: number, heightMm: number): CupModel => ({
  kind: "parametric-cup",
  topDiameterMm,
  bottomDiameterMm,
  heightMm,
  rimMm: 3,
  bandTopOffsetMm: 6,
  bandBottomOffsetMm: 8,
  material: "paper-white",
});
const bodyOf = (model: CupModel): SurfaceSource => ({ ...cup12oz, model });
const CUP_8OZ = bodyOf(cup(80, 56, 92));

const face = (
  code: "FRONT" | "BACK" | "LEFT" | "RIGHT" | "TOP" | "BOTTOM",
  w: number,
  h: number,
) => ({
  code,
  name: code,
  xMm: 0,
  yMm: 0,
  widthMm: w,
  heightMm: h,
  shape: { type: "rect" as const },
  uvMapping: { meshPart: code.toLowerCase() },
});
const BOX: SurfaceSource = {
  model: { kind: "parametric-box", widthMm: 200, depthMm: 150, heightMm: 80, material: "kraft" },
  printAreas: [
    face("TOP", 200, 150),
    face("FRONT", 200, 80),
    face("BACK", 200, 80),
    face("LEFT", 150, 80),
    face("RIGHT", 150, 80),
    face("BOTTOM", 200, 150),
  ],
};
const BOX_PAGES: PageBoxMm[] = [
  [-5, -5, 205, 155],
  [-5, -5, 205, 85],
  [-5, -5, 205, 85],
  [-5, -5, 155, 85],
  [-5, -5, 155, 85],
  [-5, -5, 205, 155],
];

const RECT_8OZ: PageBoxMm = [-5, -13, 218.63, 89.78];
const FAN_8OZ: PageBoxMm = [-7.37, -12.35, 247.1, 108.06];

describe("surfacesOfPages: the file says which form it was drawn in", () => {
  it.each([
    ["the hint", "RECT_MEDIAN"],
    ["no hint (the template stopped offering the method)", undefined],
    ["a wrong hint (sent before the rectangle existed the other way round)", "FLAT_DEVELOPED"],
  ])("a rectangle page is a RECT_MEDIAN cup with %s", (_, hint) => {
    const read = surfacesOfPages(CUP_8OZ, [RECT_8OZ], hint);
    expect(read?.source.artworkForm).toBe("RECT_MEDIAN");
    expect(read?.surfaces.byCode.BODY?.kind).toBe("rect");
  });

  it.each(["FLAT_DEVELOPED", undefined, "RECT_MEDIAN"])(
    "a fan page is a FLAT_DEVELOPED cup (hint %s)",
    (hint) => {
      const read = surfacesOfPages(CUP_8OZ, [FAN_8OZ], hint);
      expect(read?.source.artworkForm).toBe("FLAT_DEVELOPED");
      expect(read?.surfaces.byCode.BODY?.kind).toBe("sector");
    },
  );

  it("the 12 oz cup's files, with a bleed inside the margin", () => {
    expect(surfacesOfPages(cup12oz, [[-5, -13, 240.62, 108.02]])?.source.artworkForm).toBe(
      "RECT_MEDIAN",
    );
    expect(surfacesOfPages(cup12oz, [[-7.47, -12.29, 276.86, 128.43]])?.source.artworkForm).toBe(
      "FLAT_DEVELOPED",
    );
  });

  it("a box: six pages in the template's order", () => {
    expect(surfacesOfPages(BOX, BOX_PAGES)?.surfaces.order).toEqual([
      "TOP",
      "FRONT",
      "BACK",
      "LEFT",
      "RIGHT",
      "BOTTOM",
    ]);
  });
});

describe("surfacesOfPages refuses a file of another template", () => {
  it("another cup's page", () => {
    expect(surfacesOfPages(CUP_8OZ, [[-5, -13, 240.62, 108.02]])).toBeNull();
  });
  it("a page too few or too many", () => {
    expect(surfacesOfPages(BOX, BOX_PAGES.slice(0, 5))).toBeNull();
    expect(surfacesOfPages(CUP_8OZ, [RECT_8OZ, RECT_8OZ])).toBeNull();
    expect(surfacesOfPages(CUP_8OZ, [])).toBeNull();
  });
  it("pages in another order", () => {
    expect(
      surfacesOfPages(
        BOX,
        [...BOX_PAGES].sort((a, b) => a[3] - b[3]),
      ),
    ).toBeNull();
  });
});

describe("pageFits", () => {
  const front = createSurfaces(BOX).byCode.FRONT;
  if (!front) throw new Error("no front face");

  it("the print area's box alone, as files had before 2026-12-03", () => {
    expect(pageFits([0, 0, 200, 80], front)).toBe(true);
  });
  it("a bleed wider than the margin moves every side out by the same", () => {
    expect(pageFits([-8, -8, 208, 88], front)).toBe(true);
    expect(pageFits([-8, -5, 205, 85], front)).toBe(false);
  });
  it("on a cup only the sides without an unprinted band grow with the bleed", () => {
    const body = createSurfaces({ ...CUP_8OZ, artworkForm: "RECT_MEDIAN" }).byCode.BODY;
    if (!body) throw new Error("no body");
    // Unprinted bands 6 mm over and 8 mm under the print: with 5 mm of margin they reach 11 and 13 mm out.
    expect(pageFits([-10, -13, 223.63, 89.78], body)).toBe(true);
    expect(pageFits([-12, -13, 225.63, 90.78], body)).toBe(true);
  });
  it("half a millimetre of rounding is not another page; two are", () => {
    expect(pageFits([-5.3, -5, 205, 85.2], front)).toBe(true);
    expect(pageFits([-5, -5, 207, 85], front)).toBe(false);
    expect(pageFits([-5, -5, 203, 85], front)).toBe(false);
  });
});
