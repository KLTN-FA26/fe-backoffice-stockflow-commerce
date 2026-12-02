import { describe, expect, it } from "vitest";

import { cupDto } from "../test-fixtures";
import { defaultsFor } from "./print-defaults";

import type { BagModel } from "../model3d/model-types";
import type { PrintConfigDto } from "../types";

const BAG: BagModel = {
  kind: "parametric-bag",
  widthMm: 240,
  gussetMm: 110,
  heightMm: 310,
  topFoldMm: 30,
  handle: "flat",
  material: "kraft-white",
};
const storedBag = (model: BagModel): PrintConfigDto =>
  cupDto({
    model,
    printAreas: (["FRONT", "BACK", "LEFT", "RIGHT"] as const).map((code) => ({
      code,
      name: code,
      xMm: 0,
      yMm: 0,
      widthMm: code === "FRONT" || code === "BACK" ? model.widthMm : model.gussetMm,
      heightMm: model.heightMm - model.topFoldMm,
      shape: { type: "rect" },
      uvMapping: { meshPart: `print:${code}` },
    })),
  });

describe("defaultsFor — the figures the file cannot tell (owner decision 2026-12-01)", () => {
  it("a stored bag keeps its top fold and handle; its material is the file's, not a form field", () => {
    const values = defaultsFor("parametric-bag", storedBag(BAG));
    expect(values).toMatchObject({ topFoldMm: 30, handle: "flat" });
    expect(values).not.toHaveProperty("bagMaterial");
  });

  it("no bleed, safe margin, seam, glue flap or bottom fold in the form", () => {
    for (const kind of ["parametric-cup", "parametric-bag"] as const) {
      const keys = Object.keys(defaultsFor(kind, null));
      for (const gone of ["safeMarginMm", "bleedMm", "seamMm", "glueFlapMm", "bottomFoldMm"]) {
        expect(keys).not.toContain(gone);
      }
    }
  });
});
