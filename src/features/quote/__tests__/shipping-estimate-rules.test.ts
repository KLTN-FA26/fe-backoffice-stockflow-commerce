/**
 * Shipping fee rules mirrored from the BE `FreightBudgetMath` (HOP-DONG-API shipping-fee-2026-12-01 §1.2, §1.6), checked
 * with the worked example of §1.13: line A 300 cartons [150, 150], line B 100 cartons [60, 40], budget 3 300 000 đ.
 */
import { describe, expect, it } from "vitest";

import {
  batchTotals,
  budgetDifference,
  defaultBatchSplit,
  effectiveSplit,
  emptyBatches,
  lineFee,
  plannedBatchesOf,
  roundHalfUp,
  shippingFee,
} from "../shipping-estimate-rules";

describe("Chia đều số thùng theo đợt (VC-10, §1.2)", () => {
  it("7 thùng / 3 đợt → [3, 2, 2]; 300 / 2 → [150, 150]; 1 đợt giữ nguyên", () => {
    expect(defaultBatchSplit(7, 3)).toEqual([3, 2, 2]);
    expect(defaultBatchSplit(300, 2)).toEqual([150, 150]);
    expect(defaultBatchSplit(60, 1)).toEqual([60]);
  });

  it("dòng chưa gõ ô nào theo số thùng; ô gõ tay giữ nguyên; ô không phải số → null", () => {
    expect(effectiveSplit({ cartons: "100", batchCartons: [] }, 2)).toEqual([50, 50]);
    expect(effectiveSplit({ cartons: "100", batchCartons: ["60", "40"] }, 2)).toEqual([60, 40]);
    expect(effectiveSplit({ cartons: "100", batchCartons: ["60", "x"] }, 2)).toBeNull();
  });

  it("tổng từng đợt trên cả báo giá và đợt trống (luật 3): hai dòng 1 thùng / 3 đợt → đợt 2, 3 trống", () => {
    const splits = [defaultBatchSplit(1, 3), defaultBatchSplit(1, 3)];
    const totals = batchTotals(splits, 3);
    expect(totals).toEqual([2, 0, 0]);
    expect(emptyBatches(totals)).toEqual([2, 3]);
    expect(
      emptyBatches(
        batchTotals(
          [
            [150, 150],
            [60, 40],
          ],
          2,
        ),
      ),
    ).toEqual([]);
  });

  it("số đợt ngoài 1..20 hoặc trống → 1 (BE lưu 1 khi vắng)", () => {
    expect(plannedBatchesOf("3")).toBe(3);
    expect(plannedBatchesOf("")).toBe(1);
    expect(plannedBatchesOf("21")).toBe(1);
  });
});

describe("Phí vận chuyển = Σ phụ phí × thùng và chênh lệch với ngân sách (VC-1, VC-2, §1.6, §1.13)", () => {
  it("S_A 7.334 × 300 + S_B 10.000 × 100 = 3.200.200 đ; D = −99.800 đ, D% = −3,02", () => {
    expect(lineFee(7_334, 300)).toBe(2_200_200);
    const fee = shippingFee([
      { cartons: 300, surcharge: 7_334 },
      { cartons: 100, surcharge: 10_000 },
    ]);
    expect(fee).toEqual({ fee: 3_200_200, missing: 0 });
    expect(budgetDifference(fee.fee, 3_300_000)).toEqual({ difference: -99_800, percent: -3.02 });
  });

  it("phí theo gợi ý 3.300.200 → dư 200 đ (phần làm tròn lên), D% = 0,01", () => {
    expect(budgetDifference(7_334 * 300 + 11_000 * 100, 3_300_000)).toEqual({
      difference: 200,
      percent: 0.01,
    });
  });

  it("dòng chưa có phụ phí không cộng vào phí và được đếm là thiếu; không có ngân sách → không có chênh lệch", () => {
    expect(
      shippingFee([
        { cartons: 10, surcharge: null },
        { cartons: 5, surcharge: 0 },
      ]),
    ).toEqual({ fee: 0, missing: 1 });
    expect(budgetDifference(1_000, null)).toBeNull();
    expect(budgetDifference(1_000, 0)).toEqual({ difference: 1_000, percent: null });
  });

  it("HALF_UP như BE: nửa làm tròn ra xa số 0", () => {
    expect(roundHalfUp(2.345, 2)).toBe(2.35);
    expect(roundHalfUp(-2.345, 2)).toBe(-2.35);
    expect(roundHalfUp(7_333.33335, 4)).toBe(7_333.3334);
  });
});
