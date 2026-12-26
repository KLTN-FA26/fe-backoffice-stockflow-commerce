import { describe, expect, it } from "vitest";

import { printConfigSaveInputSchema } from "../schemas";
import { BAG_BODY, BOX_BODY, CUP, cupDto, model3dWithFile } from "../test-fixtures";
import { savedFile } from "./print-config-test-utils";
import { defaultsFor } from "./print-defaults";
import { buildSaveInput, templateOfSource } from "./save-input";

import type { BagModel, PrintAreaCode } from "../model3d";

const BODY_MESH = [{ printAreaCode: "BODY" as PrintAreaCode, meshName: "print:BODY" }];
const FACES = (["FRONT", "BACK", "LEFT", "RIGHT"] as const).map((code) => ({
  printAreaCode: code,
  meshName: `print:${code}`,
}));
const bagModel = BAG_BODY.model;

const stored = cupDto({ model3d: model3dWithFile() });

describe("buildSaveInput", () => {
  it("a measured cup and the defaults give the configuration, its area table and the file", () => {
    const file = savedFile("cup.glb");
    const input = buildSaveInput({
      source: { model: CUP, printMeshes: BODY_MESH },
      stored: null,
      defaults: defaultsFor("parametric-cup", null),
      file,
    });
    expect(input).not.toBeNull();
    expect(input?.config.model).toEqual(CUP);
    expect(input?.config.printAreas).toEqual([{ code: "BODY", name: "Thân ly" }]);
    expect(input?.config.surfaces).toEqual([{ printAreaCode: "BODY", meshName: "print:BODY" }]);
    expect(input?.config).toMatchObject({
      code: "CUP-BODY",
      minDpi: 300,
    });
    expect(input?.config).not.toHaveProperty("printColor");
    expect(input?.file).toEqual(file);
    expect(input?.stored).toBeNull();
    expect(printConfigSaveInputSchema.safeParse(input).success).toBe(true);
  });

  it("the material and the figures are the file's: no default touches them (kltn-docs 01 §4.10, 2026-12-02)", () => {
    const fromFile = { ...CUP, material: "pp" as const };
    const input = buildSaveInput({
      source: { model: fromFile, printMeshes: BODY_MESH },
      stored: null,
      defaults: defaultsFor("parametric-cup", null),
      file: savedFile(),
    });
    expect(input?.config.model).toEqual(fromFile);
    // Owner decision 2026-12-01: an area is its code and name only, no margin or bleed.
    expect(input?.config.printAreas[0]).toEqual({ code: "BODY", name: "Thân ly" });
  });

  it("a four-face bag gives its four areas with the bag defaults and passes the save schema", () => {
    const input = buildSaveInput({
      source: { model: bagModel, printMeshes: FACES },
      stored: null,
      defaults: defaultsFor("parametric-bag", null),
      file: savedFile(),
    });
    expect(input?.config.printAreas).toEqual([
      { code: "FRONT", name: "Mặt trước" },
      { code: "BACK", name: "Mặt sau" },
      { code: "LEFT", name: "Hông trái" },
      { code: "RIGHT", name: "Hông phải" },
    ]);
    expect(input?.config.surfaces.map((s) => s.meshName)).toEqual(FACES.map((f) => f.meshName));
    expect(input?.config).toMatchObject({ code: "BAG-FACES", minDpi: 300 });
    expect(printConfigSaveInputSchema.safeParse(input).success).toBe(true);
  });

  it("a box gives its six areas, lid first and bottom last, with the box defaults and passes the save schema", () => {
    const input = buildSaveInput({
      source: { model: BOX_BODY.model, printMeshes: BOX_BODY.surfaces },
      stored: null,
      defaults: defaultsFor("parametric-box", null),
      file: savedFile("box.glb"),
    });
    expect(input?.config).toMatchObject({ code: "BOX-FACES", name: "Sáu mặt hộp", minDpi: 300 });
    expect(input?.config.model).toEqual(BOX_BODY.model);
    expect(input?.config.printAreas).toEqual([
      { code: "TOP", name: "Mặt nắp" },
      { code: "FRONT", name: "Mặt trước" },
      { code: "BACK", name: "Mặt sau" },
      { code: "LEFT", name: "Mặt trái" },
      { code: "RIGHT", name: "Mặt phải" },
      { code: "BOTTOM", name: "Mặt đáy" },
    ]);
    expect(input?.config.surfaces).toEqual(BOX_BODY.surfaces);
    expect(printConfigSaveInputSchema.safeParse(input).success).toBe(true);
  });

  it("a box file over a box kept as a four-face bag is a new thing: not the bag's code and name", () => {
    const input = buildSaveInput({
      source: { model: BOX_BODY.model, printMeshes: BOX_BODY.surfaces },
      stored: bagStored(),
      defaults: defaultsFor("parametric-box", bagStored()),
      file: savedFile("box.glb"),
    });
    expect(input?.config).toMatchObject({ code: "BOX-FACES", name: "Sáu mặt hộp" });
    expect(input?.stored).toMatchObject({ templateId: "tpl-1", version: 3 });
    expect(printConfigSaveInputSchema.safeParse(input).success).toBe(true);
  });

  it("a bag sends its top fold and bottom margin as the file measured them (kltn-docs 01 §4.10, 2026-12-03)", () => {
    const input = buildSaveInput({
      source: { model: { ...BAG_MODEL, topFoldMm: 30, bottomMarginMm: 12 }, printMeshes: FACES },
      stored: null,
      defaults: defaultsFor("parametric-bag", null),
      file: savedFile(),
    });
    expect(input?.config.model).toMatchObject({ topFoldMm: 30, bottomMarginMm: 12 });
    expect(input?.config.model).not.toHaveProperty("handle");
  });

  it("with no new file it re-sends the stored model and sends no checksum, changing only the defaults", () => {
    const input = buildSaveInput({
      source: null,
      stored,
      defaults: { ...defaultsFor("parametric-cup", stored), maxFileSizeMb: 20 },
    });
    expect(input?.file).toBeUndefined();
    expect(input).not.toHaveProperty("modelFileChecksum");
    expect(input?.stored).toMatchObject({ hasFile: true });
    expect(input?.config.model).toEqual(CUP);
    expect(input?.config.maxFileSizeMb).toBe(20);
    expect(input?.config.code).toBe(stored.code);
    expect(input?.stored).toMatchObject({ templateId: "tpl-1", version: 3 });
    expect(input?.config.surfaces).toEqual(stored.model3d?.surfaces);
    expect(printConfigSaveInputSchema.safeParse(input).success).toBe(true);
  });

  it("with a new file on a stored configuration it keeps the stored code and the form's file rules", () => {
    const withRules = { ...stored, minDpi: 600, maxFileSizeMb: 20 };
    const input = buildSaveInput({
      source: { model: CUP, printMeshes: BODY_MESH },
      stored: withRules,
      defaults: defaultsFor("parametric-cup", withRules),
      file: savedFile(),
    });
    expect(input?.config).toMatchObject({
      code: "CUP12-BODY",
      minDpi: 600,
      maxFileSizeMb: 20,
    });
    expect(input).not.toHaveProperty("modelFileChecksum");
  });

  it("save sends the file rules just edited, not the stored ones", () => {
    const edited = {
      ...defaultsFor("parametric-cup", { ...stored, minDpi: 600 }),
      minDpi: 450,
      allowedFileFormats: ["image/webp" as const],
      maxFileSizeMb: 20,
      allowedFontCodes: ["lobster", "oswald"],
    };
    const input = buildSaveInput({
      source: null,
      stored: { ...stored, minDpi: 600 },
      defaults: edited,
    });
    expect(input?.config).toMatchObject({
      minDpi: 450,
      allowedFileFormats: ["image/webp"],
      maxFileSizeMb: 20,
      allowedFontCodes: ["lobster", "oswald"],
    });
    expect(printConfigSaveInputSchema.safeParse(input).success).toBe(true);
  });

  it("a null font list is sent as no limit", () => {
    const input = buildSaveInput({
      source: null,
      stored: { ...stored, allowedFontCodes: ["lobster"] },
      defaults: { ...defaultsFor("parametric-cup", stored), allowedFontCodes: null },
    });
    expect(input?.config).toMatchObject({ allowedFontCodes: null });
  });

  it("gives nothing to save without a measurement and without a stored model", () => {
    const empty = defaultsFor("parametric-cup", null);
    expect(buildSaveInput({ source: null, stored: null, defaults: empty })).toBeNull();
    expect(
      buildSaveInput({ source: null, stored: cupDto({ model: null }), defaults: empty }),
    ).toBeNull();
  });

  it("a configuration written before files were required takes free edits: its values go back as they were read", () => {
    const legacy = cupDto({
      model: { ...CUP, topDiameterMm: 90.123456 },
      model3d: { hasFile: false, fileName: null, fileChecksum: null, surfaces: [] },
    });
    const input = buildSaveInput({
      source: null,
      stored: legacy,
      defaults: { ...defaultsFor("parametric-cup", legacy), minDpi: 450 },
    });
    expect(input?.config.model).toEqual({ ...CUP, topDiameterMm: 90.123456 });
    expect(input?.config.minDpi).toBe(450);
    expect(input?.config.surfaces).toEqual([]);
    expect(input?.stored).toMatchObject({ hasFile: false, surfaces: [] });
    expect(printConfigSaveInputSchema.safeParse(input).success).toBe(true);
  });
});

const BAG_MODEL: BagModel = {
  kind: "parametric-bag",
  bottomMarginMm: 0,
  material: "kraft-brown",
  widthMm: 260,
  gussetMm: 120,
  heightMm: 280,
  topFoldMm: 0,
};
const bagStored = () =>
  cupDto({
    code: "BAG-X",
    name: "Túi X",
    model: { ...BAG_MODEL, heightMm: 320, topFoldMm: 40 },
    printAreas: FACES.map((f) => ({
      ...cupDto().printAreas[0],
      code: f.printAreaCode,
      name: f.printAreaCode,
    })),
    model3d: { ...model3dWithFile(), surfaces: FACES },
  });

describe("buildSaveInput: a template written before files were required, saving a free field", () => {
  const noFile = (surfaces: { printAreaCode: PrintAreaCode; meshName: string }[]) => ({
    hasFile: false,
    fileName: null,
    fileChecksum: null,
    surfaces,
  });
  const freeEdit = (stored: ReturnType<typeof cupDto>, kind: "parametric-bag" | "parametric-cup") =>
    buildSaveInput({
      source: null,
      stored,
      defaults: {
        ...defaultsFor(kind, stored),
        minDpi: 450,
      },
    });

  it.each([
    ["an empty table", []],
    ["a partial table", FACES.slice(0, 2)],
  ])(
    "a bag with %s keeps its four areas and its table as stored, and passes the BE's rules",
    (_name, table) => {
      const stored = cupDto({ ...bagStored(), model3d: noFile(table) });
      let input: ReturnType<typeof buildSaveInput> = null;
      expect(() => (input = freeEdit(stored, "parametric-bag"))).not.toThrow();
      expect(input).not.toBeNull();
      const checked = printConfigSaveInputSchema.safeParse(input);
      expect(checked.success).toBe(true);
      if (!checked.success) return;
      expect(checked.data.config.printAreas.map((a) => a.code)).toEqual([
        "FRONT",
        "BACK",
        "LEFT",
        "RIGHT",
      ]);
      expect(checked.data.config.surfaces).toEqual(table);
      expect(checked.data.config.model).toMatchObject({
        bottomMarginMm: 0,
        heightMm: 320,
        topFoldMm: 40,
      });
    },
  );

  it("a cup with an empty table saves a free field the same way", () => {
    const stored = cupDto({ model3d: noFile([]) });
    const checked = printConfigSaveInputSchema.safeParse(freeEdit(stored, "parametric-cup"));
    expect(checked.success).toBe(true);
    if (!checked.success) return;
    expect(checked.data.config.printAreas.map((a) => a.code)).toEqual(["BODY"]);
    expect(checked.data.config.surfaces).toEqual([]);
    expect(checked.data.config.model).toMatchObject({
      material: "paper-white",
      rimMm: 3,
      topDiameterMm: 90,
    });
    expect(checked.data.config.minDpi).toBe(450);
  });

  it("a bag whose stored template has no print area at all gives nothing to save instead of throwing", () => {
    const stored = cupDto({ ...bagStored(), printAreas: [], model3d: noFile([]) });
    expect(freeEdit(stored, "parametric-bag")).toBeNull();
  });
});

describe("buildSaveInput: bag bands, kind change", () => {
  it("a bag's print areas are its height less the measured top fold and bottom margin", () => {
    const model = { ...BAG_MODEL, heightMm: 320, topFoldMm: 30, bottomMarginMm: 10 };
    const source = { model, printMeshes: FACES };
    const defaults = defaultsFor("parametric-bag", null);
    const derived = templateOfSource({ source, stored: null, defaults });
    expect(derived?.template.printAreas.map((a) => a.heightMm)).toEqual([280, 280, 280, 280]);
    expect(derived?.model).toEqual(model);
  });

  it("a stored bag saved without a file sends its figures exactly as read, whatever their decimals", () => {
    const odd = cupDto({
      ...bagStored(),
      model: { ...BAG_MODEL, heightMm: 320.1234567, topFoldMm: 40.3 },
    });
    const input = buildSaveInput({
      source: null,
      stored: odd,
      defaults: { ...defaultsFor("parametric-bag", odd), minDpi: 450 },
    });
    expect(input?.config.model).toMatchObject({ heightMm: 320.1234567, topFoldMm: 40.3 });
  });

  it("a bag file replacing a cup configuration gets the bag's code and name", () => {
    const input = buildSaveInput({
      source: { model: BAG_MODEL, printMeshes: FACES },
      stored: { ...stored, name: "Ly giấy 12oz - thân ly" },
      defaults: defaultsFor("parametric-bag", null),
      file: savedFile(),
    });
    expect(input?.config).toMatchObject({ code: "BAG-FACES", name: "Bốn mặt túi" });
  });

  it("a configuration saved before models existed keeps its stored name and code on an overwrite save", () => {
    const old = { ...cupDto({ code: "OLD-CUP", name: "Ly giấy cũ" }), model: null };
    const input = buildSaveInput({
      source: { model: CUP, printMeshes: BODY_MESH },
      stored: old,
      defaults: defaultsFor("parametric-cup", null),
      file: savedFile(),
    });
    expect(input?.config).toMatchObject({ code: "OLD-CUP", name: "Ly giấy cũ" });
  });
});

describe("defaultsFor", () => {
  it("starts from the constants, per kind", () => {
    expect(defaultsFor("parametric-cup", null)).toMatchObject({ minDpi: 300, maxFileSizeMb: 50 });
    expect(defaultsFor("parametric-cup", null)).not.toHaveProperty("printColor");
    // the rim and the material are read from the file, not defaults (kltn-docs 01 §4.10, 2026-12-02)
    expect(defaultsFor("parametric-cup", null)).not.toHaveProperty("rimMm");
    expect(defaultsFor("parametric-cup", null)).not.toHaveProperty("cupMaterial");
    // nothing of a bag's model is typed either (kltn-docs 01 §4.10, 2026-12-03)
    expect(defaultsFor("parametric-bag", null)).not.toHaveProperty("topFoldMm");
  });

  it("reads the stored configuration when it is of the same kind, the constants when it is not", () => {
    const same = cupDto({ model: { ...CUP, rimMm: 5 }, minDpi: 600 });
    expect(defaultsFor("parametric-cup", same)).toMatchObject({ minDpi: 600 });
    expect(defaultsFor("parametric-bag", same)).toMatchObject({ minDpi: 600 });
  });
});
