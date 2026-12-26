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
  bottomMarginMm: 0,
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
  it("a stored bag's figures are not form fields: they are the file's (kltn-docs 01 §4.10, 2026-12-03)", () => {
    const values = defaultsFor("parametric-bag", storedBag(BAG));
    for (const key of ["topFoldMm", "bottomMarginMm", "handle", "bagMaterial"]) {
      expect(values).not.toHaveProperty(key);
    }
  });

  it("no bleed, safe margin, seam, glue flap or bottom fold in the form", () => {
    for (const kind of ["parametric-cup", "parametric-bag", "parametric-box"] as const) {
      const keys = Object.keys(defaultsFor(kind, null));
      for (const gone of ["safeMarginMm", "bleedMm", "seamMm", "glueFlapMm", "bottomFoldMm"]) {
        expect(keys).not.toContain(gone);
      }
    }
  });
});
