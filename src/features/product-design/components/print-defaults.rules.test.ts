/**
 * The form's schema against BE `PrintConfigRules` (origin/develop 3672ffb7): the file rules, each on the field the BE
 * names. Nothing of the model is typed (kltn-docs 01 §4.10).
 */
import { describe, expect, it } from "vitest";

import { defaultsFor, printDefaultsSchema } from "./print-defaults";

import type { PrintDefaultsValues } from "./print-defaults";

const CUP_FORM = defaultsFor("parametric-cup", null);
const BAG_FORM = defaultsFor("parametric-bag", null);

/** The fields refused, with their messages. */
function refused(schema: typeof printDefaultsSchema, values: PrintDefaultsValues) {
  const parsed = schema.safeParse(values);
  return parsed.success ? [] : parsed.error.issues.map((i) => [i.path.join("."), i.message]);
}

describe("printDefaultsSchema: nothing of the model is typed", () => {
  // kltn-docs 01 §4.10: a bag's top fold and bottom margin are measured on the file (2026-12-03), no handle
  it("the form holds the file rules only", () => {
    for (const form of [CUP_FORM, BAG_FORM]) {
      expect(Object.keys(form).sort()).toEqual([
        "allowedFileFormats",
        "allowedFontCodes",
        "maxFileSizeMb",
        "minDpi",
        "printColor",
      ]);
    }
  });
});

describe("printDefaultsSchema: the file rules (BE PrintConfigRules)", () => {
  const rules = (patch: Partial<PrintDefaultsValues>) => ({ ...CUP_FORM, ...patch });

  it.each([
    ["minDpi", 72, 71],
    ["minDpi", 2400, 2401],
    ["maxFileSizeMb", 1, 0],
    ["maxFileSizeMb", 50, 51],
  ] as const)("%s: %d passes, %d is refused on that field", (field, ok, over) => {
    expect(refused(printDefaultsSchema, rules({ [field]: ok }))).toEqual([]);
    expect(refused(printDefaultsSchema, rules({ [field]: over })).map(([path]) => path)).toEqual([
      field,
    ]);
  });

  it("printColor is In màu or Chỉ in đen only (kltn-docs 01 §4.10, 2026-12-02)", () => {
    expect(refused(printDefaultsSchema, rules({ printColor: "BLACK_ONLY" }))).toEqual([]);
    const parsed = printDefaultsSchema.safeParse({ ...rules({}), printColor: "CMYK" });
    expect(parsed.success ? [] : parsed.error.issues.map((i) => i.path.join("."))).toEqual([
      "printColor",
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
