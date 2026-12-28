import { describe, expect, it } from "vitest";

import { costEntryFormSchema, emptyCostEntry, toEnterCostsBody } from "../costing-input";
import { overrideFormSchema, toOverrideBody } from "../input-schemas";
import { costingFactsSchema, pricingCostsSchema } from "../pricing-schemas";
import { copyCandidateDtoSchema, costSheetDtoSchema } from "../schemas";
import {
  costAtCartons,
  costOriginLabel,
  lastCostOf,
  overrideFormDefaults,
  previousSheetOf,
  singleBreakOf,
} from "../selectors";
import { costs, facts, historicSheet, oldBand, oldSheet, sheet } from "./fixtures";

import type { CostEntryFormValues } from "../costing-input";

const TODAY = "2026-12-18";
const parsedFacts = costingFactsSchema.parse(facts);
const issues = (form: CostEntryFormValues) => {
  const result = costEntryFormSchema(TODAY).safeParse(form);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
};
const withCost = (unitCost: string): CostEntryFormValues => {
  const form = emptyCostEntry(parsedFacts);
  return { ...form, lines: form.lines.map((line) => ({ ...line, unitCost })) };
};

describe("cost entry form — one unit cost per line, freight included (HOP-DONG-API §4.2)", () => {
  it("starts with one blank row per line of the request", () => {
    expect(emptyCostEntry(parsedFacts).lines).toEqual([
      { lineId: "line-1", sku: "LY-12OZ-TSM", unitCost: "" },
    ]);
  });
  it("sends every line with its whole VND cost and the facts' version; blank validity left to the policy", () => {
    expect(issues(withCost("1250"))).toEqual([]);
    expect(toEnterCostsBody(withCost("1250"), 4)).toEqual({
      version: 4,
      lines: [{ lineId: "line-1", unitCost: 1250 }],
    });
    expect(
      toEnterCostsBody({ ...withCost("1"), validUntil: "2027-01-31", note: " Giá giấy " }, 4),
    ).toMatchObject({ validUntil: "2027-01-31", note: "Giá giấy" });
  });
  it("refuses a blank or zero cost, '1.250', a validity before today and a long note", () => {
    expect(issues(withCost(""))).toEqual(["lines.0.unitCost"]);
    expect(issues(withCost("0"))).toEqual(["lines.0.unitCost"]);
    expect(issues(withCost("1.250"))).toEqual(["lines.0.unitCost"]);
    expect(issues({ ...withCost("10"), validUntil: "2026-12-17" })).toEqual(["validUntil"]);
    expect(issues({ ...withCost("10"), note: "x".repeat(501) })).toEqual(["note"]);
  });
});

describe("contract shapes", () => {
  it("the facts and the costs parse as the contract sends them", () => {
    expect(parsedFacts.lines[0]?.inks).toHaveLength(1);
    expect(pricingCostsSchema.parse(costs).lines[0]?.history).toEqual([]);
  });
  it("a new sheet has one break and names its request; an old closed one keeps several", () => {
    const now = costSheetDtoSchema.parse(sheet);
    expect(singleBreakOf(now.breaks)?.unitCost).toBe(1000);
    expect(now.pricingRequestNumber).toBe("YCG-20261221-0001");
    const old = costSheetDtoSchema.parse(historicSheet);
    expect(old.status).toBe("CLOSED");
    expect(old.state).toBe("CLOSED");
    expect(singleBreakOf(old.breaks)).toBeNull();
  });
  it("an origin the screen does not know shows as its code", () => {
    expect(costOriginLabel("REUSED")).not.toBe("REUSED");
    expect(costOriginLabel("ROUTE_CHANGE")).toBe("ROUTE_CHANGE");
    expect(costOriginLabel("NEW_ONE")).toBe("NEW_ONE");
  });
});

describe("'Lần trước' — the SKU's latest cost", () => {
  const candidate = (
    validFrom: string,
    breaks: { minCartons: number; unitCost: number }[],
    sku = "LY",
  ) =>
    copyCandidateDtoSchema.parse({
      sheetId: validFrom,
      sku,
      customerSkuId: "x",
      customerId: "y",
      revisedBy: false,
      sameCustomer: true,
      state: "VALID",
      validFrom,
      validUntil: "2027-12-31",
      breaks,
    });

  it("reads an old sheet at the line's cartons (largest break at or below, else the lowest)", () => {
    const breaks = [
      { minCartons: 20, unitCost: 1000 },
      { minCartons: 50, unitCost: 900 },
    ];
    expect(costAtCartons(breaks, 60)).toBe(900);
    expect(costAtCartons(breaks, 30)).toBe(1000);
    expect(costAtCartons(breaks, 5)).toBe(1000);
    expect(costAtCartons([], 5)).toBeNull();
  });
  it("takes the newest candidate", () => {
    const older = candidate("2026-10-01", [{ minCartons: 1, unitCost: 700 }]);
    const newer = candidate("2026-12-01", [{ minCartons: 1, unitCost: 820 }]);
    expect(lastCostOf([older, newer], "LY", 100)).toBe("820");
    expect(lastCostOf([], "LY", 100)).toBeNull();
  });
  it("never takes the cost of another SKU on the same cup, however new", () => {
    const own = candidate("2026-10-01", [{ minCartons: 1, unitCost: 700 }]);
    const other = candidate("2026-12-28", [{ minCartons: 1, unitCost: 790 }], "LY-KHACH-KHAC");
    expect(lastCostOf([other, own], "LY", 10)).toBe("700");
    expect(lastCostOf([other], "LY", 10)).toBeNull();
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

describe("override form — one pair per sheet", () => {
  const defaults = overrideFormDefaults(costSheetDtoSchema.parse({ ...sheet, override: oldBand }));

  it("starts from the band, a reason required, min not above target", () => {
    expect(defaults).toEqual({ min: "20", target: "35", reason: "Khách lâu năm" });
    expect(overrideFormSchema.safeParse({ ...defaults, reason: " " }).success).toBe(false);
    expect(overrideFormSchema.safeParse({ ...defaults, min: "40" }).success).toBe(false);
    expect(overrideFormSchema.safeParse({ ...defaults, min: "12,5" }).success).toBe(true);
  });
  it("sends the band's version and the pair, no per-break pairs", () => {
    expect(toOverrideBody({ ...defaults, min: "12,5" }, 4)).toEqual({
      version: 4,
      minMarkupPercent: 12.5,
      targetMarkupPercent: 35,
      reason: "Khách lâu năm",
    });
    expect(toOverrideBody(defaults, undefined)).not.toHaveProperty("version");
  });
});
