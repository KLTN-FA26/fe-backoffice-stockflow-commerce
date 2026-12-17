import { describe, expect, it } from "vitest";

import {
  costSheetFormSchema,
  emptyCostSheetForm,
  overrideFormSchema,
  parseCartonCounts,
  toEnterBody,
  toOverrideBody,
} from "../input-schemas";
import { copyCandidateDtoSchema, costSheetDtoSchema } from "../schemas";
import {
  formForRequest,
  formWithCandidate,
  overrideFormDefaults,
  previousSheetOf,
} from "../selectors";
import { oldBand, oldSheet, sheet } from "./fixtures";

const TODAY = "2026-12-18";
const valid = (form: ReturnType<typeof emptyCostSheetForm>) =>
  costSheetFormSchema(TODAY).safeParse(form);
const messages = (form: ReturnType<typeof emptyCostSheetForm>) => {
  const result = valid(form);
  return result.success ? [] : result.error.issues.map((i) => i.path.join("."));
};

describe("cost sheet form", () => {
  const base = {
    ...emptyCostSheetForm("ly-12oz"),
    breaks: [{ minCartons: "20", unitCost: "1250" }],
  };

  it("accepts a whole VND cost and sends the SKU upper case, blank dates left to the policy", () => {
    expect(valid(base).success).toBe(true);
    expect(toEnterBody(base)).toEqual({
      sku: "LY-12OZ",
      breaks: [{ minCartons: 20, unitCost: 1250 }],
    });
  });
  it("refuses '1.250' (a dot is not a thousands separator here), zero, and two rows of one count", () => {
    expect(messages({ ...base, breaks: [{ minCartons: "20", unitCost: "1.250" }] })).toEqual([
      "breaks.0.unitCost",
    ]);
    expect(messages({ ...base, breaks: [{ minCartons: "20", unitCost: "0" }] })).toEqual([
      "breaks.0.unitCost",
    ]);
    expect(
      messages({
        ...base,
        breaks: [
          { minCartons: "20", unitCost: "1" },
          { minCartons: "20", unitCost: "2" },
        ],
      }),
    ).toEqual(["breaks.1.minCartons"]);
  });
  it("refuses more than 10 breaks and a count above 1,000,000", () => {
    const eleven = Array.from({ length: 11 }, (_, i) => ({
      minCartons: String(i + 1),
      unitCost: "1",
    }));
    expect(messages({ ...base, breaks: eleven })).toEqual(["breaks"]);
    expect(messages({ ...base, breaks: [{ minCartons: "1000001", unitCost: "1" }] })).toEqual([
      "breaks.0.minCartons",
    ]);
  });
  it("validity: from not after today, until not before today nor from", () => {
    expect(messages({ ...base, validFrom: "2026-12-19" })).toEqual(["validFrom"]);
    expect(messages({ ...base, validUntil: "2026-12-17" })).toEqual(["validUntil"]);
    expect(messages({ ...base, validFrom: "2026-12-10", validUntil: "2026-12-18" })).toEqual([]);
  });
});

describe("previousSheetOf — the sheet this one replaced", () => {
  it("is the next older SUPERSEDED sheet of the SKU", () => {
    const now = costSheetDtoSchema.parse(sheet);
    const old = costSheetDtoSchema.parse(oldSheet);
    expect(previousSheetOf([now, old], now)?.id).toBe(old.id);
    expect(previousSheetOf([now], now)).toBeNull();
  });
});

describe("filling the form", () => {
  it("a quote request's SKU: the sheet's breaks with costs, then the counts asked that are not breaks, cost blank", () => {
    const form = formForRequest("LY-12OZ", [100, 20], {
      breaks: [{ minCartons: 20, unitCost: 1000 }],
    });
    expect(form.breaks).toEqual([
      { minCartons: "20", unitCost: "1000" },
      { minCartons: "100", unitCost: "" },
    ]);
  });
  it("'Chép từ mã khác' copies the breaks and names the source sheet", () => {
    const candidate = copyCandidateDtoSchema.parse({
      sheetId: "c1",
      sku: "OLD",
      customerSkuId: "x",
      customerId: "y",
      revisedBy: true,
      sameCustomer: true,
      state: "VALID",
      validFrom: TODAY,
      validUntil: TODAY,
      breaks: [{ minCartons: 50, unitCost: 800 }],
    });
    const form = formWithCandidate(emptyCostSheetForm("NEW"), candidate);
    expect(form).toMatchObject({ sku: "NEW", sourceSheetId: "c1", sourceSku: "OLD" });
    expect(toEnterBody(form)).toMatchObject({
      sourceSheetId: "c1",
      breaks: [{ minCartons: 50, unitCost: 800 }],
    });
  });
});

describe("override form", () => {
  const defaults = overrideFormDefaults(costSheetDtoSchema.parse({ ...sheet, override: oldBand }));

  it("starts from the band, a reason required, min not above target", () => {
    expect(defaults).toMatchObject({ min: "20", target: "35", reason: "Khách lâu năm" });
    expect(overrideFormSchema.safeParse({ ...defaults, reason: " " }).success).toBe(false);
    expect(overrideFormSchema.safeParse({ ...defaults, min: "40" }).success).toBe(false);
    expect(overrideFormSchema.safeParse({ ...defaults, min: "12,5" }).success).toBe(true);
  });
  it("sends the band's version and only the per-break pairs typed", () => {
    const body = toOverrideBody(
      {
        ...defaults,
        min: "12,5",
        breaks: [
          { minCartons: 50, min: "10", target: "20" },
          { minCartons: 20, min: "", target: "" },
        ],
      },
      4,
    );
    expect(body).toEqual({
      version: 4,
      minMarkupPercent: 12.5,
      targetMarkupPercent: 35,
      breaks: [{ minCartons: 50, min: 10, target: 20 }],
      reason: "Khách lâu năm",
    });
    expect(toOverrideBody(defaults, undefined)).not.toHaveProperty("version");
  });
});

describe("parseCartonCounts", () => {
  it("reads counts separated by commas or spaces, each once, ascending", () => {
    expect(parseCartonCounts("100, 20 20;50")).toEqual([20, 50, 100]);
    expect(parseCartonCounts("")).toBeNull();
    expect(parseCartonCounts("0, 5")).toBeNull();
    expect(parseCartonCounts("1.5")).toBeNull();
    expect(parseCartonCounts(Array.from({ length: 21 }, (_, i) => i + 1).join(","))).toBeNull();
  });
});
