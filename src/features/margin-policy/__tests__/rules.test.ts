import { describe, expect, it } from "vitest";

import { MARGIN_POLICY_PERMISSIONS as P } from "@/constants";
import {
  MARGIN_POLICY_LABELS as L,
  MARGIN_POLICY_MESSAGES as M,
  PRINT_PRODUCT_SHAPE_LABELS,
} from "@/constants/labels-margin-policy";

import { defaultForm, typePairForm } from "../form-schemas";
import { marginActions, typePairActions } from "../lifecycle";
import { marginChangeDto, marginImpactDto, marginPolicyDto } from "../schemas";
import {
  changeFilterActive,
  changeFilterParams,
  changeSubject,
  changeValue,
  defaultFormValues,
  defaultsMoveBands,
  digestTime,
  impactKey,
  impactRows,
  labelOf,
  minutesToTime,
} from "../selectors";
import { change, impact, policy, rawChange } from "./fixtures";

const valid = defaultFormValues(marginPolicyDto.parse(policy).defaults);
const issues = (values: Record<string, string>) => {
  const result = defaultForm.safeParse({ ...valid, ...values });
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
};

describe("margin policy contracts (MarginPolicyService records)", () => {
  it("parses the policy with omitted nullables and a LocalTime with or without seconds", () => {
    const parsed = marginPolicyDto.parse(policy);
    expect(parsed.defaults.updatedByName).toBeNull();
    expect(parsed.productTypes[0]?.pair).toBeNull();
    expect(parsed.productTypes[1]?.pair?.version).toBe(2);
    expect(
      marginPolicyDto.parse({
        ...policy,
        defaults: { ...policy.defaults, costDigestTime: "08:00:00" },
      }).defaults.costDigestTime,
    ).toBe("08:00:00");
    expect(marginPolicyDto.safeParse({ defaults: policy.defaults }).success).toBe(false);
  });
  it("names the shape of a cup, a bag and a box type", () => {
    const [type] = policy.productTypes;
    const productTypes = ["CUP", "BAG", "BOX"].map((shape) => ({ ...type, shape }));
    const parsed = marginPolicyDto.parse({ ...policy, productTypes });
    expect(
      parsed.productTypes.map(({ shape }) => labelOf(PRINT_PRODUCT_SHAPE_LABELS, shape)),
    ).toEqual(["Ly", "Túi", "Hộp"]);
  });
  it("parses a change row and an impact as the BE serialises them", () => {
    expect(change({}).sku).toBeNull();
    // an enum value the FE does not know yet reads "UNKNOWN" (tolerant), shown as a dash
    const unknown = marginChangeDto.parse(rawChange({ field: "NEW_FIELD", layer: "NEW_LAYER" }));
    expect([unknown.field, unknown.layer]).toEqual(["UNKNOWN", "UNKNOWN"]);
    expect(labelOf(L.fields, unknown.field)).toBe(L.unknown);
    expect(marginImpactDto.parse(impact).quotes[0]?.salesName).toBeNull();
  });
});

describe("forms mirror MarginPair and PricingPolicy (BR-Q05)", () => {
  it("accepts the seed and a comma decimal", () => {
    expect(issues({})).toEqual({});
    const out = defaultForm.parse({ ...valid, minMarkupPercent: "12,5", note: "  " });
    expect(out.minMarkupPercent).toBe(12.5);
    expect(out.suggestedPriceStep).toBe(1);
    expect(out.note).toBeNull();
  });
  it("refuses a percent over 1000, three decimals, a negative and min above target", () => {
    expect(issues({ targetMarkupPercent: "1000.01" }).targetMarkupPercent).toBe(M.percent);
    expect(issues({ minMarkupPercent: "1.234" }).minMarkupPercent).toBe(M.percent);
    expect(issues({ minMarkupPercent: "-1" }).minMarkupPercent).toBe(M.percent);
    expect(issues({ minMarkupPercent: "40", targetMarkupPercent: "30" }).minMarkupPercent).toBe(
      M.order,
    );
    expect(
      typePairForm.safeParse({ minMarkupPercent: "30", targetMarkupPercent: "30", note: "" })
        .success,
    ).toBe(true);
  });
  it("refuses a step outside the set, the bounds of days and hours, and a bad time", () => {
    expect(issues({ suggestedPriceStep: "20" }).suggestedPriceStep).toBe(M.step);
    expect(issues({ costValidityDays: "366" }).costValidityDays).toBe(M.validity);
    expect(issues({ costValidityDays: "0" }).costValidityDays).toBe(M.validity);
    expect(issues({ costExpiryNoticeDays: "61" }).costExpiryNoticeDays).toBe(M.notice);
    expect(issues({ priceReviewDueHours: "241" }).priceReviewDueHours).toBe(M.hours);
    expect(issues({ costDigestTime: "24:00" }).costDigestTime).toBe(M.time);
    expect(issues({ note: "x".repeat(501) }).note).toBe(M.noteLength);
  });
});

describe("selectors", () => {
  it("formats every field of the history in its unit", () => {
    expect(changeValue(change({ minBefore: 10, targetBefore: 30 }), "before")).toBe("10% / 30%");
    expect(changeValue(change({ layer: "PRODUCT_TYPE" }), "before")).toBe(L.followsCompany);
    expect(changeValue(change({ layer: "SKU" }), "after")).toBe(L.noBand);
    expect(changeValue(change({ field: "COST_DIGEST_TIME", valueAfter: 450 }), "after")).toBe(
      "07:30",
    );
    expect(changeValue(change({ field: "COST_VALIDITY_DAYS", valueAfter: 45 }), "after")).toBe(
      L.days(45),
    );
    expect(changeValue(change({ field: "PRICE_REVIEW_DUE_HOURS", valueBefore: 8 }), "before")).toBe(
      L.hours(8),
    );
  });
  it("names the subject of a change without ids", () => {
    expect(changeSubject(change({ layer: "PRODUCT_TYPE", printProductTypeName: "Ly PET" }))).toBe(
      "Ly PET",
    );
    expect(changeSubject(change({ layer: "SKU", sku: "SKU-1", minCartons: 50 }))).toBe(
      `SKU-1 · ${L.fromCartons(50)}`,
    );
    expect(changeSubject(change({ layer: "SKU", sku: "SKU-1" }))).toBe("SKU-1");
  });
  it("flattens the impact per tier and keys a preview by its values", () => {
    const rows = impactRows(marginImpactDto.parse(impact));
    expect(rows).toHaveLength(2);
    expect(rows[1]?.quoteNumber).toBe("BG-2612-0001");
    const input = { layer: "DEFAULT" as const, minMarkupPercent: 10, targetMarkupPercent: 30 };
    expect(impactKey(input)).toBe(impactKey({ ...input }));
    expect(impactKey(input)).not.toBe(impactKey({ ...input, suggestedPriceStep: 100 }));
  });
  it("previews only a change of the pair or the price step", () => {
    const d = marginPolicyDto.parse(policy).defaults;
    const out = defaultForm.parse(valid);
    expect(defaultsMoveBands(out, d)).toBe(false);
    expect(defaultsMoveBands({ ...out, costValidityDays: 60 }, d)).toBe(false);
    expect(defaultsMoveBands({ ...out, suggestedPriceStep: 100 }, d)).toBe(true);
    expect(defaultsMoveBands({ ...out, targetMarkupPercent: 35 }, d)).toBe(true);
  });
  it("reads times both ways", () => {
    expect(digestTime("08:00:00")).toBe("08:00");
    expect(minutesToTime(0)).toBe("00:00");
  });
});

describe("gating by permission only (seed V20270420000400)", () => {
  const grants = (codes: string[]) => (code: string) => codes.includes(code);
  it("SM / AD edit, KT / ĐP read, Sale nothing; UPDATE without READ edits nothing", () => {
    expect(marginActions(grants([P.read, P.update]))).toEqual({ read: true, edit: true });
    expect(marginActions(grants([P.read]))).toEqual({ read: true, edit: false });
    expect(marginActions(grants([]))).toEqual({ read: false, edit: false });
    expect(marginActions(grants([P.update]))).toEqual({ read: false, edit: false });
  });
  it("a type offers set, or edit and remove; a reader none", () => {
    const [plain, paired] = marginPolicyDto.parse(policy).productTypes;
    if (!plain || !paired) throw new Error("fixture");
    expect(typePairActions(plain, true)).toEqual(["set"]);
    expect(typePairActions(paired, true)).toEqual(["edit", "remove"]);
    expect(typePairActions(paired, false)).toEqual([]);
  });
});

describe("history filters (GET .../changes layer, from, to)", () => {
  it("sends Vietnam days as instants, `to` exclusive at the next midnight; nothing when open", () => {
    expect(changeFilterParams({ layer: null, from: "", to: "" })).toEqual({});
    expect(
      changeFilterParams({ layer: "PRODUCT_TYPE", from: "2026-12-01", to: "2026-12-31" }),
    ).toEqual({
      layer: "PRODUCT_TYPE",
      from: "2026-11-30T17:00:00.000Z",
      to: "2026-12-31T17:00:00.000Z",
    });
    expect(changeFilterActive({ layer: null, from: "", to: "" })).toBe(false);
    expect(changeFilterActive({ layer: null, from: "", to: "2026-12-31" })).toBe(true);
  });
});
