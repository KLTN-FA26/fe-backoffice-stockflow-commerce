import { describe, expect, it } from "vitest";

import { placePage } from "../page-placement";

import { cup12oz } from "../../model3d/test-support/fixtures";
import { createSurfaces } from "../../model3d/surfaces";

const surface = (artworkForm: "RECT_MEDIAN" | "FLAT_DEVELOPED") => {
  const body = createSurfaces({ ...cup12oz, artworkForm }).byCode.BODY;
  if (!body) throw new Error("no body");
  return body;
};

describe("placePage", () => {
  it("puts the print area's box of the page on the surface's print area", () => {
    for (const [form, box] of [
      ["RECT_MEDIAN", [-5, -13, 240.62, 108.02]],
      ["FLAT_DEVELOPED", [-7.47, -12.29, 276.86, 128.43]],
    ] as const) {
      const body = surface(form);
      const place = placePage(body, box);
      // The page's origin (left, and `box[3]` down from its top) is the area's bottom-left corner on the canvas.
      expect(place.left - box[0] * place.pxPerMm).toBeCloseTo(body.areaBounds.x * place.pxPerMm, 6);
      expect(place.top + box[3] * place.pxPerMm).toBeCloseTo(
        (body.areaBounds.y + body.areaBounds.height) * place.pxPerMm,
        6,
      );
      expect(place.width / place.height).toBeCloseTo(
        body.flatBounds.width / body.flatBounds.height,
        2,
      );
    }
  });

  it("8 px per mm, fewer on a face too large for the canvas limit", () => {
    expect(placePage(surface("RECT_MEDIAN"), [0, 0, 1, 1]).pxPerMm).toBe(8);
    const wide = { ...surface("RECT_MEDIAN"), flatBounds: { x: 0, y: 0, width: 1024, height: 10 } };
    expect(placePage(wide, [0, 0, 1, 1])).toMatchObject({ pxPerMm: 4, width: 4096, height: 40 });
  });
});
