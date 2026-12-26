import { describe, expect, it } from "vitest";

import { templateDifferences } from "./compare-template";
import { bandVRangeOf } from "./cup-sector";

import type { BandShape, FaceShape, PanelShape } from "./measure-types";
import type { BagModel, BoxModel, CupModel, PrintAreaCode } from "./model-types";

// Adapted from the "tolerance at exactly 1 mm" tests of the storefront's model3d-scene.test.ts,
// which went through `buildGlbScene`; here the comparison is called directly with the band the
// file would measure as (a straight cup whose figures are round numbers, so +1.0 is exact).
const straightCup: CupModel = {
  kind: "parametric-cup",
  topDiameterMm: 80,
  bottomDiameterMm: 80,
  heightMm: 100,
  rimMm: 3,
  bandTopOffsetMm: 10,
  bandBottomOffsetMm: 10,
  material: "paper-white",
};
const exactBand: BandShape = {
  kind: "band",
  topYMm: 90,
  bottomYMm: 10,
  topDiameterMm: 80,
  bottomDiameterMm: 80,
};

const bandDifferences = (shape: BandShape, model: CupModel = straightCup) =>
  templateDifferences({ code: "BODY", surface: { vRange: bandVRangeOf(model) }, shape }, model);

describe("templateDifferences: cup band", () => {
  it("reads the straight cup's band as v 10 to 90", () => {
    expect(bandVRangeOf(straightCup)).toEqual([10, 90]);
  });

  it("accepts the exact figures", () => {
    expect(bandDifferences(exactBand)).toEqual([]);
  });

  it("answers nothing for a mesh that failed its own checks", () => {
    expect(
      templateDifferences(
        { code: "BODY", surface: { vRange: bandVRangeOf(straightCup) }, shape: null },
        straightCup,
      ),
    ).toEqual([]);
  });

  it.each([
    ["band top Y", { topYMm: 91 }, { topYMm: 91.1 }, "Y đỉnh thân in"],
    ["band bottom Y", { bottomYMm: 11 }, { bottomYMm: 11.1 }, "Y đáy thân in"],
    ["top diameter", { topDiameterMm: 81 }, { topDiameterMm: 81.1 }, "đường kính đỉnh thân in"],
    [
      "bottom diameter",
      { bottomDiameterMm: 81 },
      { bottomDiameterMm: 81.1 },
      "đường kính đáy thân in",
    ],
  ])("%s: 1.0 mm off passes, 1.1 mm off is reported", (_label, pass, fail, text) => {
    expect(bandDifferences({ ...exactBand, ...pass })).toEqual([]);
    const out = bandDifferences({ ...exactBand, ...fail });
    expect(out).toHaveLength(1);
    expect(out[0]).toContain(text);
  });

  it("says a flat face is not a cup body", () => {
    const face: FaceShape = {
      kind: "face",
      widthMm: 100,
      heightMm: 100,
      bottomYMm: 0,
      offsetMm: 0,
      centreMm: 0,
    };
    expect(
      templateDifferences(
        { code: "BODY", surface: { vRange: bandVRangeOf(straightCup) }, shape: face },
        straightCup,
      ),
    ).toEqual(["BODY: file là mặt phẳng, mẫu là thân ly"]);
  });
});

describe("templateDifferences: bag faces", () => {
  const bag: BagModel = {
    kind: "parametric-bag",
    widthMm: 260,
    gussetMm: 120,
    heightMm: 320,
    topFoldMm: 40,
    bottomMarginMm: 0,
    material: "kraft-brown",
  };
  const surface = { vRange: [0, 280] as const };
  const front: FaceShape = {
    kind: "face",
    widthMm: 260,
    heightMm: 280,
    bottomYMm: 0,
    offsetMm: 60,
    centreMm: 0,
  };

  it("accepts a face that is the template's face", () => {
    expect(templateDifferences({ code: "FRONT", surface, shape: front }, bag)).toEqual([]);
  });

  it("reports width, plane and a sideways shift past 1 mm", () => {
    const out = templateDifferences(
      {
        code: "FRONT",
        surface,
        shape: { ...front, widthMm: 262, offsetMm: 58.5, centreMm: 1.5 },
      },
      bag,
    );
    expect(out).toEqual([
      "FRONT rộng: file 262 mm, mẫu 260 mm",
      "FRONT vị trí mặt: file 58.5 mm, mẫu 60 mm",
      "FRONT lệch tâm theo chiều ngang 1.5 mm (tâm file 1.5 mm, mẫu 0 mm)",
    ]);
  });

  it("says a cup body is not a bag face", () => {
    expect(templateDifferences({ code: "FRONT", surface, shape: exactBand }, bag)).toEqual([
      "FRONT: file là thân ly, mẫu là mặt túi",
    ]);
  });
});

describe("templateDifferences: box faces", () => {
  const box: BoxModel = {
    kind: "parametric-box",
    widthMm: 200,
    depthMm: 150,
    heightMm: 80,
    material: "kraft-white",
  };
  const surface = { vRange: [0, 80] as const };
  const compare = (code: PrintAreaCode, shape: FaceShape | PanelShape | BandShape) =>
    templateDifferences({ code, surface, shape }, box);
  const wall = (over: Partial<FaceShape> = {}): FaceShape => ({
    kind: "face",
    widthMm: 200,
    heightMm: 80,
    bottomYMm: 0,
    offsetMm: 75,
    centreMm: 0,
    ...over,
  });
  const panel = (over: Partial<PanelShape> = {}): PanelShape => ({
    kind: "panel",
    widthMm: 200,
    depthMm: 150,
    yMm: 80,
    centreXMm: 0,
    centreZMm: 0,
    ...over,
  });

  it("accepts the six faces of the box", () => {
    expect(compare("FRONT", wall())).toEqual([]);
    expect(compare("BACK", wall({ offsetMm: -75 }))).toEqual([]);
    expect(compare("RIGHT", wall({ widthMm: 150, offsetMm: 100 }))).toEqual([]);
    expect(compare("LEFT", wall({ widthMm: 150, offsetMm: -100 }))).toEqual([]);
    expect(compare("TOP", panel())).toEqual([]);
    expect(compare("BOTTOM", panel({ yMm: 0 }))).toEqual([]);
  });

  it("a lid lies loose between the walls: up to 6 mm smaller passes, 8 mm or larger than the box does not", () => {
    expect(compare("TOP", panel({ widthMm: 194, depthMm: 144 }))).toEqual([]);
    expect(compare("TOP", panel({ widthMm: 192 }))).toEqual([
      "TOP rộng: file 192 mm, nắp của hộp này từ 194 đến 200 mm",
    ]);
    expect(compare("TOP", panel({ depthMm: 152 }))).toEqual([
      "TOP sâu: file 152 mm, nắp của hộp này từ 144 đến 150 mm",
    ]);
  });

  it("a smaller lid may sit off the middle, but not reach out past the walls", () => {
    const small = { widthMm: 196, depthMm: 146 };
    expect(compare("TOP", panel({ ...small, centreZMm: -2 }))).toEqual([]);
    expect(compare("TOP", panel({ ...small, centreZMm: 5 }))).toEqual([
      "TOP chìa ra ngoài thân hộp 3 mm theo trục Z",
    ]);
  });

  it("holds the base to the box's whole footprint, on the table", () => {
    expect(compare("BOTTOM", panel({ widthMm: 196, yMm: 4, centreXMm: 2 }))).toEqual([
      "BOTTOM rộng: file 196 mm, mẫu 200 mm",
      "BOTTOM vị trí mặt: file 4 mm, mẫu 0 mm",
      "BOTTOM tâm theo trục X: file 2 mm, mẫu 0 mm",
    ]);
  });

  it("reports a wall by the box's own figures", () => {
    expect(compare("FRONT", wall({ heightMm: 78, bottomYMm: 2 }))).toEqual([
      "FRONT cao: file 78 mm, mẫu 80 mm",
      "FRONT đáy Y: file 2 mm, mẫu 0 mm",
    ]);
  });

  it("says a cup body is not a face of a box, and a wall is not its lid", () => {
    expect(compare("FRONT", exactBand)).toEqual(["FRONT: file là thân ly, mẫu là mặt hộp"]);
    expect(compare("TOP", wall())).toEqual([
      "TOP: phần in trong file không phải là mặt này của mẫu",
    ]);
  });
});
