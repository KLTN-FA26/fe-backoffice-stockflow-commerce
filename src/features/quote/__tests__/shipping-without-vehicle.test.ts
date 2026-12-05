/**
 * Owner decision 2026-12-05: the quote's shipping estimate no longer carries a vehicle budget. The screen must work with
 * the new backend (fields gone) and with an older one still sending them — without ever reading them: each retired field
 * of the older answer is a getter that throws when read.
 */
import { describe, expect, it } from "vitest";

import { BUDGET_PRICED, FREIGHT_READY } from "../__fixtures__/quote-freight";
import { quoteFreightDtoSchema } from "../quote-freight-schemas";
import { quoteShippingBudgetSchema, quoteShippingSnapshotSchema } from "../shipping-budget-schemas";

/** What an older backend still sends on `/budget`, on `QuoteResponse.freight` and on a sent snapshot. */
const RETIRED = [
  "routeKind",
  "contingencyPercent",
  "status",
  "notPricedReason",
  "batches",
  "estimatedCost",
  "budget",
  "suggestedDifference",
  "difference",
  "differencePercent",
  "whole",
  "perBatch",
] as const;
const RETIRED_LINE = ["budgetShare", "budgetPerCarton", "budgetSurchargePerCarton"] as const;

const withPoisoned = <T extends object>(input: T, keys: readonly string[]): T => {
  const result = { ...input };
  for (const key of keys)
    Object.defineProperty(result, key, {
      enumerable: true,
      get() {
        throw new Error(`read retired field ${key}`);
      },
    });
  return result;
};

describe("phí vận chuyển báo giá không còn ngân sách xe (quyết định 05/12)", () => {
  it("đọc câu trả lời của BE mới: gợi ý theo khoảng cách còn nguyên", () => {
    const result = quoteShippingBudgetSchema.parse(BUDGET_PRICED);
    expect(result.distanceShippingFee?.fee).toBe(480_000);
    expect(result.lines[0]?.suggestedSurchargePerCarton).toBe(8_000);
    for (const key of RETIRED) expect(result).not.toHaveProperty(key);
  });

  it("BE cũ vẫn gửi các trường xe: không đọc tới, không vỡ màn", () => {
    const older = withPoisoned(
      {
        ...BUDGET_PRICED,
        lines: BUDGET_PRICED.lines.map((line) => withPoisoned(line, RETIRED_LINE)),
      },
      RETIRED,
    );
    const result = quoteShippingBudgetSchema.parse(older);
    expect(result.suggestedFee).toBe(480_000);
    expect(result.lines[0]).not.toHaveProperty("budgetSurchargePerCarton");
    expect(() =>
      quoteFreightDtoSchema.parse(withPoisoned(FREIGHT_READY.freight, RETIRED)),
    ).not.toThrow();
    const snapshot = withPoisoned(
      {
        revision: 1,
        plannedDeliveryBatches: 2,
        sentAt: BUDGET_PRICED.computedAt,
        shippingFee: 480_000,
      },
      RETIRED,
    );
    expect(quoteShippingSnapshotSchema.parse(snapshot).shippingFee).toBe(480_000);
  });
});
