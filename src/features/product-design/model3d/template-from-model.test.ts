import { describe, expect, it } from "vitest";

import {
  customizationTemplateSchema,
  type BagModel,
  type BoxModel,
  type CupModel,
  type PrintAreaCode,
} from "./model-types";
import { templateFromModel } from "./template-from-model";

const cup = (over: Partial<CupModel> = {}): CupModel => ({
  kind: "parametric-cup",
  topDiameterMm: 90,
  bottomDiameterMm: 60,
  heightMm: 110,
  rimMm: 3,
  bandTopOffsetMm: 6,
  bandBottomOffsetMm: 8,
  material: "paper-white",
  ...over,
});

const bag = (over: Partial<BagModel> = {}): BagModel => ({
  kind: "parametric-bag",
  widthMm: 260,
  gussetMm: 120,
  heightMm: 280,
  topFoldMm: 0,
  bottomMarginMm: 0,
  material: "kraft-brown",
  ...over,
});

const box: BoxModel = {
  kind: "parametric-box",
  widthMm: 200,
  depthMm: 150,
  heightMm: 80,
  material: "kraft-white",
};

const codes = (...list: PrintAreaCode[]) => list.map((printAreaCode) => ({ printAreaCode }));

describe("templateFromModel: cup", () => {
  // The storefront also compared with its `cup12oz` fixture; the area literal below is that fixture's.
  it("describes the same print area as the 12 oz cup of the mock (CUP12-BODY)", () => {
    const template = templateFromModel(cup(), codes("BODY"));
    expect(template.printAreas).toHaveLength(1);
    const [area] = template.printAreas;
    expect(area).toEqual({
      code: "BODY",
      name: "Thân ly",
      xMm: 0,
      yMm: 0,
      // The band's own box, no glue flap (owner decision 2026-12-01; was 279.67 × 120.85 with it).
      widthMm: 269.39,
      heightMm: 117.43,
      shape: {
        type: "annular-sector",
        innerRadiusMm: 230.04,
        outerRadiusMm: 327.05,
        sweepRad: 0.84894,
      },
      uvMapping: { meshPart: "body" },
    });
  });

  it("parses with the template schema", () => {
    const template = templateFromModel(cup(), codes("BODY"));
    expect(customizationTemplateSchema.safeParse(template).success).toBe(true);
  });

  it("uses the model and the file rules of the defaults", () => {
    const template = templateFromModel(cup({ material: "kraft" }), codes("BODY"));
    expect(template.model).toEqual(cup({ material: "kraft" }));
    expect(template).toMatchObject({
      minDpi: 300,
      allowedFileFormats: ["image/png", "image/jpeg"],
      maxFileSizeMb: 50,
      allowedFontCodes: null,
    });
    // FE-02 §5: no print colour on a template any more, the colour limit belongs to the print method
    expect(template).not.toHaveProperty("printColor");
  });

  it("takes the file rules from the defaults argument", () => {
    const template = templateFromModel(cup(), codes("BODY"), { minDpi: 600 });
    expect(template.minDpi).toBe(600);
    expect(customizationTemplateSchema.safeParse(template).success).toBe(true);
  });

  it("unrolls a straight cup as a rect and still parses", () => {
    const template = templateFromModel(
      cup({ topDiameterMm: 80, bottomDiameterMm: 80, bandTopOffsetMm: 10, bandBottomOffsetMm: 10 }),
      codes("BODY"),
    );
    const [area] = template.printAreas;
    expect(area?.shape).toEqual({ type: "rect" });
    expect(customizationTemplateSchema.safeParse(template).success).toBe(true);
    // circumference wide (π·80 = 251.33, no seam), slant minus the offsets high
    expect(area?.widthMm).toBeCloseTo(Math.PI * 80, 1);
    expect(area?.heightMm).toBeCloseTo(110 - 20, 1);
  });
});

describe("templateFromModel: bag", () => {
  it("makes a rect print area for each face the file has, in the order front, back, left, right", () => {
    const template = templateFromModel(bag(), codes("RIGHT", "FRONT", "BACK", "LEFT"));
    expect(template.printAreas.map((a) => a.code)).toEqual(["FRONT", "BACK", "LEFT", "RIGHT"]);
    expect(template.printAreas.map((a) => a.widthMm)).toEqual([260, 260, 120, 120]);
    expect(template.printAreas.every((a) => a.heightMm === 280)).toBe(true);
    expect(template.printAreas.every((a) => a.shape.type === "rect")).toBe(true);
    // the four faces of the storefront's `bagM` fixture (height 280 = 320 - 40 top fold)
    const face = (code: "FRONT" | "BACK" | "LEFT" | "RIGHT", name: string, widthMm: number) => ({
      code,
      name,
      xMm: 0,
      yMm: 0,
      widthMm,
      heightMm: 280,
      shape: { type: "rect" },
      uvMapping: { meshPart: code.toLowerCase() },
    });
    expect(template.printAreas).toEqual([
      face("FRONT", "Mặt trước", 260),
      face("BACK", "Mặt sau", 260),
      face("LEFT", "Hông trái", 120),
      face("RIGHT", "Hông phải", 120),
    ]);
    expect(template).not.toHaveProperty("printColor");
    expect(customizationTemplateSchema.safeParse(template).success).toBe(true);
  });

  it("leaves out the faces the file does not have", () => {
    const template = templateFromModel(bag(), codes("FRONT", "LEFT"));
    expect(template.printAreas.map((a) => a.code)).toEqual(["FRONT", "LEFT"]);
  });

  it("takes the printable height off the top fold", () => {
    const template = templateFromModel(bag({ heightMm: 320, topFoldMm: 40 }), codes("FRONT"));
    expect(template.printAreas[0]?.heightMm).toBe(280);
  });

  it("refuses a bag with no faces", () => {
    expect(() => templateFromModel(bag(), [])).toThrow();
  });
});

describe("templateFromModel: box", () => {
  it("makes the six areas of the contract, each to the edges of its face", () => {
    const template = templateFromModel(
      box,
      codes("BOTTOM", "RIGHT", "LEFT", "BACK", "FRONT", "TOP"),
    );
    const face = (code: PrintAreaCode, name: string, widthMm: number, heightMm: number) => ({
      code,
      name,
      xMm: 0,
      yMm: 0,
      widthMm,
      heightMm,
      shape: { type: "rect" },
      uvMapping: { meshPart: code.toLowerCase() },
    });
    expect(template.printAreas).toEqual([
      face("TOP", "Mặt nắp", 200, 150),
      face("FRONT", "Mặt trước", 200, 80),
      face("BACK", "Mặt sau", 200, 80),
      face("LEFT", "Mặt trái", 150, 80),
      face("RIGHT", "Mặt phải", 150, 80),
      face("BOTTOM", "Mặt đáy", 200, 150),
    ]);
    expect(customizationTemplateSchema.safeParse(template).success).toBe(true);
  });

  it("refuses a box with no faces", () => {
    expect(() => templateFromModel(box, [])).toThrow();
  });
});
