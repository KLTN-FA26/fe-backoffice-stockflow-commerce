/**
 * A draft whose check is not ready (BE `requirePricingReady`) tells lines with no cost apart from plate fees that cannot
 * be decided. The payload is QT-20261218-9708 as the real backend answered it: every tier fine, the plate fee of a
 * retired set nobody decided to make again NOT_READY - never "Còn dòng chưa có giá vốn".
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderScreen } from "@/test/api-screen";

import { RETIRED_NO_REMAKE_COST_CHECK } from "../__fixtures__/price-check-not-ready";
import { SKU } from "../__fixtures__/quote-ds02";
import { QuotePriceWarnings } from "../components/form/QuotePriceWarnings";
import { priceCheckDtoSchema } from "../quote-costing-schemas";
import { linesWithoutCost, notReadyPlateFees, pricingNotReadyReason } from "../selectors";

import type { Quote } from "../types";

const check = priceCheckDtoSchema.parse(RETIRED_NO_REMAKE_COST_CHECK);

describe("pricingNotReadyReason", () => {
  it("names the plate fee and what is missing, not a line without a cost", () => {
    expect(linesWithoutCost(check)).toBe(0);
    expect(notReadyPlateFees(check).map((fee) => fee.sku)).toEqual([SKU]);
    expect(pricingNotReadyReason(check)).toBe(`Phí khuôn ${SKU}: Chờ quyết làm lại`);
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
      `Còn dòng chưa có giá vốn · Phí khuôn ${SKU}: Chờ quyết làm lại`,
    );
  });

  it("ready, or frozen (sent / under review): nothing to say", () => {
    expect(pricingNotReadyReason({ ...check, ready: true })).toBeNull();
    expect(pricingNotReadyReason({ ...check, snapshot: true })).toBeNull();
    expect(pricingNotReadyReason(null)).toBeNull();
  });
});

describe("the form's warnings beside the totals", () => {
  const row = { lineNo: 1, sku: SKU, name: null };
  const show = (priceCheck: Quote["priceCheck"], verdict: "ok" | "needsApproval") =>
    renderScreen(
      <QuotePriceWarnings
        quote={{ priceCheck } as unknown as Quote}
        rows={[{ ...row, verdict }]}
      />,
      "SALES_STAFF",
    );

  it("says the plate fee cannot be decided while every line is fine", () => {
    show(check, "ok");
    expect(screen.getByText("1 phí khuôn còn chờ")).toBeVisible();
    expect(screen.getByText(`Phí khuôn ${SKU}: Chờ quyết làm lại`)).toBeVisible();
    expect(screen.queryByText(/dòng chưa có giá vốn/)).toBeNull();
  });

  it("a line below the floor and a plate fee waiting: both, in one line", () => {
    show(check, "needsApproval");
    expect(screen.getByText("1 dòng cần duyệt giá · 1 phí khuôn còn chờ")).toBeVisible();
  });

  it("nothing wrong: nothing said (every line has its own verdict in the table)", () => {
    const { container } = show(null, "ok");
    expect(container).toHaveTextContent("");
  });
});
