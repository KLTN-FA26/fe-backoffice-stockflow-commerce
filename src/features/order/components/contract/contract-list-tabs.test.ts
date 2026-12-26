import { describe, expect, it } from "vitest";

import { CONTRACT_TABS, contractTabFilters, contractTabOf } from "./contract-list-tabs";

const TODAY = "2026-12-25";
const NONE = { status: [], signByBefore: "", termsReview: "" };

describe("contractTabOf", () => {
  it("reads every tab back from the filters it sets", () => {
    for (const { value } of CONTRACT_TABS) {
      expect(contractTabOf(contractTabFilters(value, TODAY), TODAY)).toBe(value);
    }
  });

  it("nothing filtered is 'Tất cả', which stands first", () => {
    expect(contractTabOf(NONE, TODAY)).toBe("all");
    expect(CONTRACT_TABS[0]?.value).toBe("all");
  });

  it.each([
    ["two statuses", { ...NONE, status: ["SENT", "CUSTOMER_SIGNED"] }],
    ["a draft sent back", { ...NONE, status: ["DRAFT"], termsReview: "REJECTED" }],
    ["a deadline other than today", { ...NONE, signByBefore: "2027-01-01" }],
    ["a status no tab has", { ...NONE, status: ["CANCELLED"] }],
  ])("%s belongs to no tab", (_name, filters) => {
    expect(contractTabOf(filters, TODAY)).toBeNull();
  });
});
