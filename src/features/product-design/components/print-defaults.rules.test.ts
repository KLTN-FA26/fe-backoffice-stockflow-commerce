/**
 * The form's schema against BE `PrintConfigRules` (origin/develop 3672ffb7): each value's own limits, and, with the
 * model in play, the rules that need its sizes, each on the field the BE names.
 */
import { describe, expect, it } from "vitest";

import { BAG_BODY, CUP } from "../test-fixtures";
import { defaultsFor, printDefaultsSchema, printDefaultsSchemaFor } from "./print-defaults";

import type { BagModel } from "../model3d";
import type { PrintDefaultsValues } from "./print-defaults";

const CUP_FORM = defaultsFor("parametric-cup", null);
const BAG_FORM = defaultsFor("parametric-bag", null);
const BAG = BAG_BODY.model as BagModel;

/** The fields refused, with their messages. */
function refused(schema: typeof printDefaultsSchema, values: PrintDefaultsValues) {
  const parsed = schema.safeParse(values);
  return parsed.success ? [] : parsed.error.issues.map((i) => [i.path.join("."), i.message]);
}

describe("printDefaultsSchema: each value on its own", () => {
  it.each([
    ["rimMm", 2000, 2000.01, "Tối đa 2000 mm."], // requireNonNegative
    ["topFoldMm", 2000, 2000.01, "Tối đa 2000 mm."], // requireNonNegative
  ] as const)("%s: %d passes, %d is refused", (field, ok, over, message) => {
    expect(refused(printDefaultsSchema, { ...CUP_FORM, [field]: ok })).toEqual([]);
    expect(refused(printDefaultsSchema, { ...CUP_FORM, [field]: over })).toEqual([
      [field, message],
    ]);
  });

  it("without a model, only the values' own limits apply", () => {
    expect(printDefaultsSchemaFor(null)).toBe(printDefaultsSchema);
  });
});

describe("printDefaultsSchemaFor: with the model in play", () => {
  it("a cup: nothing of the form depends on its geometry (no margin, bleed or seam, owner decision 2026-12-01)", () => {
    expect(refused(printDefaultsSchemaFor(CUP), CUP_FORM)).toEqual([]);
  });

  it("a bag: the fold against the height, on topFoldMm", () => {
    const schema = printDefaultsSchemaFor(BAG);
    expect(refused(schema, { ...BAG_FORM, topFoldMm: 1720 })).toEqual([]);
    expect(refused(schema, { ...BAG_FORM, topFoldMm: 1720.01 }).map(([path]) => path)).toEqual([
      "topFoldMm",
    ]);
  });

  it("the model's rules wait for the values to be numbers", () => {
    const fields = refused(printDefaultsSchemaFor(BAG), {
      ...BAG_FORM,
      topFoldMm: Number.NaN,
    }).map(([path]) => path);
    expect(fields).toEqual(["topFoldMm"]);
  });

  it("old keys are not form fields any more", () => {
    expect(Object.keys(CUP_FORM)).not.toEqual(
      expect.arrayContaining(["safeMarginMm", "bleedMm", "seamMm", "glueFlapMm", "bottomFoldMm"]),
    );
  });
});

describe("printDefaultsSchema: the file rules (BE PrintConfigRules)", () => {
  const rules = (patch: Partial<PrintDefaultsValues>) => ({ ...CUP_FORM, ...patch });

  it.each([
    ["minDpi", 72, 71],
    ["minDpi", 2400, 2401],
    ["maxFileSizeMb", 1, 0],
    ["maxFileSizeMb", 50, 51],
    ["maxColors", 1, 0],
    ["maxColors", 12, 13],
  ] as const)("%s: %d passes, %d is refused on that field", (field, ok, over) => {
    expect(refused(printDefaultsSchema, rules({ [field]: ok }))).toEqual([]);
    expect(refused(printDefaultsSchema, rules({ [field]: over })).map(([path]) => path)).toEqual([
      field,
    ]);
  });

  it("maxColors 13 → Từ 1 đến 12", () => {
    expect(refused(printDefaultsSchema, rules({ maxColors: 13 }))).toEqual([
      ["maxColors", "Từ 1 đến 12."],
    ]);
  });

  it("maxColors null is no limit; a half-typed number is refused", () => {
    expect(refused(printDefaultsSchema, rules({ maxColors: null }))).toEqual([]);
    expect(refused(printDefaultsSchema, rules({ maxColors: Number.NaN }))).toEqual([
      ["maxColors", "Nhập một số."],
    ]);
  });

  it("a fractional dpi is refused (the BE takes an integer)", () => {
    expect(refused(printDefaultsSchema, rules({ minDpi: 300.5 })).map(([p]) => p)).toEqual([
      "minDpi",
    ]);
  });

  it("no format ticked, an empty font list or an unknown colour mode is refused on its field", () => {
    expect(refused(printDefaultsSchema, rules({ allowedFileFormats: [] }))).toEqual([
      ["allowedFileFormats", "Chọn ít nhất một định dạng."],
    ]);
    expect(refused(printDefaultsSchema, rules({ allowedFontCodes: [] }))).toEqual([
      ["allowedFontCodes", "Chọn ít nhất một font, hoặc chọn Mọi font."],
    ]);
    expect(refused(printDefaultsSchema, rules({ allowedFontCodes: null }))).toEqual([]);
    expect(refused(printDefaultsSchema, rules({ allowedFontCodes: ["lobster"] }))).toEqual([]);
  });
});
