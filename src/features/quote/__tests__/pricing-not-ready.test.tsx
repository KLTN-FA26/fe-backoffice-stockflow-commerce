/**
 * A draft whose check is not ready (BE `requirePricingReady`) tells lines with no cost apart from plate fees that cannot
 * be decided. The payload is QT-20261218-9708 as the real backend answered it: every tier fine, the plate fee of a
 * retired set with no remake cost NOT_READY - never "Còn dòng chưa có giá vốn".
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { RETIRED_NO_REMAKE_COST_CHECK } from "../__fixtures__/price-check-not-ready";
import { CUSTOMER, CUSTOMER_ID, SKU } from "../__fixtures__/quote-ds02";
import { QuoteSummaryPanel } from "../components/form/QuoteSummaryPanel";
import { priceCheckDtoSchema } from "../quote-costing-schemas";
import { linesWithoutCost, notReadyPlateFees, pricingNotReadyReason } from "../selectors";

import type { Quote } from "../types";

const check = priceCheckDtoSchema.parse(RETIRED_NO_REMAKE_COST_CHECK);

describe("pricingNotReadyReason", () => {
  it("names the plate fee and what is missing, not a line without a cost", () => {
    expect(linesWithoutCost(check)).toBe(0);
    expect(notReadyPlateFees(check).map((fee) => fee.sku)).toEqual([SKU]);
    expect(pricingNotReadyReason(check)).toBe(`Phí khuôn ${SKU}: Bộ khuôn chưa có giá làm lại`);
  });

  it("a line with no cost and a plate fee: both, told apart", () => {
    const both = {
      ...check,
      lines: check.lines.map((line) => ({
        ...line,
        tiers: line.tiers.map((tier) => ({ ...tier, verdict: "NO_COST" as const })),
      })),
    };
    expect(pricingNotReadyReason(both)).toBe(
      `Còn dòng chưa có giá vốn · Phí khuôn ${SKU}: Bộ khuôn chưa có giá làm lại`,
    );
  });

  it("ready, or frozen (sent / under review): nothing to say", () => {
    expect(pricingNotReadyReason({ ...check, ready: true })).toBeNull();
    expect(pricingNotReadyReason({ ...check, snapshot: true })).toBeNull();
    expect(pricingNotReadyReason(null)).toBeNull();
  });
});

describe("the form's price check card", () => {
  it("says the plate fee cannot be decided while every line is fine", async () => {
    mockApi("SALES_STAFF", { get: { [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER } });
    renderScreen(
      <QuoteSummaryPanel
        customerId={CUSTOMER_ID}
        quote={{ priceCheck: check } as unknown as Quote}
        customerSkus={[
          {
            id: "v1",
            productId: "p1",
            sku: SKU,
            name: "Ly",
            ownerCustomerId: CUSTOMER_ID,
            status: "ACTIVE",
            unitsPerCarton: 1000,
          } as never,
        ]}
        rows={[{ lineNo: 1, sku: SKU, name: null, verdict: "ok" }]}
      />,
      "SALES_STAFF",
    );
    expect(await screen.findByText("1 phí khuôn chưa đủ giá")).toBeVisible();
    expect(screen.getByText(`Phí khuôn ${SKU}: Bộ khuôn chưa có giá làm lại`)).toBeVisible();
    expect(screen.queryByText(/dòng chưa có giá vốn/)).toBeNull();
  });
});
