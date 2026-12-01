/**
 * Quy tắc vượt ngân sách chuyến trên hộp đặt xe (QUYET-DINH VC-12; HOP-DONG-API §1.10 và ví dụ §1.13): B_L = 1 760 000,
 * ngưỡng 10 % → từ 1 936 000 trở lên cần duyệt (bằng ngưỡng cũng cần), chuyến NONE / PARTIAL không kiểm, ngân sách 0.
 */

import { describe, expect, it } from "vitest";

import {
  approvalCovers,
  freightCheckOf,
  freightPanelState,
  needsApproval,
  overrunPercent,
  typedPrice,
} from "./freight-selectors";

import type { FreightBudget, FreightOverrunReview } from "./types";

const review = (patch: Partial<FreightOverrunReview> = {}): FreightOverrunReview => ({
  id: "for-1",
  status: "APPROVED",
  loadId: "load-1",
  loadCode: "LD-1",
  loadStatus: "PLANNED",
  warehouseId: "wh-1",
  warehouseName: "Kho HCM",
  carrierId: "car-ghn",
  carrierName: "Giao Hàng Nhanh",
  vehicleTypeCode: null,
  vehicleTypeName: null,
  priceExclVat: 2_300_000,
  priceSource: "DISPATCHER",
  serviceCode: null,
  pickupAt: null,
  freightBudget: 1_760_000,
  budgetStatus: "FULL",
  thresholdPercent: 10,
  overrunPercent: 30.68,
  approvalLimit: 1_936_000,
  orders: [],
  requestNote: "Hết xe giá thấp",
  requestedAt: "2026-12-01T02:00:00Z",
  requestedBy: "u-dispatcher",
  requestedByName: "Điều phối",
  decidedAt: "2026-12-01T03:00:00Z",
  decidedBy: "u-manager",
  decidedByName: "QLKD",
  decisionNote: null,
  usable: true,
  version: 1,
  ...patch,
});

const budget = (patch: Partial<FreightBudget> = {}): FreightBudget => ({
  loadId: "load-1",
  loadCode: "LD-1",
  freightBudget: 1_760_000,
  budgetStatus: "FULL",
  thresholdPercent: 10,
  approvalLimit: 1_936_000,
  cartons: 210,
  cartonsWithoutBudget: 0,
  orders: [],
  pendingReview: null,
  approvedReviews: [],
  lastRejected: null,
  freightCheck: "CHECKED",
  ...patch,
});

describe("needsApproval — §1.10 P × 100 ≥ B_L × (100 + t)", () => {
  it("§1.13: 1 935 999 đặt luôn; 1 936 000 (bằng ngưỡng) cần duyệt; 2 300 000 cần đúng một lần duyệt", () => {
    expect(needsApproval(1_935_999, budget())).toBe(false);
    expect(needsApproval(1_936_000, budget())).toBe(true);
    expect(needsApproval(2_300_000, budget())).toBe(true);
  });

  it("ngưỡng có phần lẻ so chính xác (không lệch dấu phẩy động): 10,25 % trên 1 000 000 → 1 102 500", () => {
    const b = budget({ freightBudget: 1_000_000, thresholdPercent: 10.25 });
    expect(needsApproval(1_102_499, b)).toBe(false);
    expect(needsApproval(1_102_500, b)).toBe(true);
  });

  it("ngưỡng 0 (§8 O-21): mọi giá từ ngân sách trở lên cần duyệt", () => {
    const b = budget({ thresholdPercent: 0 });
    expect(needsApproval(1_759_999, b)).toBe(false);
    expect(needsApproval(1_760_000, b)).toBe(true);
  });

  it("chuyến NONE (đơn trước khi áp dụng) không kiểm; chưa có giá / giá 0 không cần duyệt", () => {
    expect(needsApproval(9_000_000, budget({ budgetStatus: "NONE", freightBudget: null }))).toBe(
      false,
    );
    expect(needsApproval(null, budget())).toBe(false);
    expect(needsApproval(0, budget())).toBe(false);
  });

  it("review fix 2026-12-01: PARTIAL bỏ qua như NONE; ngân sách 0 (FULL) → mọi giá > 0 cần duyệt", () => {
    expect(needsApproval(9_000_000, budget({ budgetStatus: "PARTIAL" }))).toBe(false);
    expect(needsApproval(1, budget({ freightBudget: 0 }))).toBe(true);
  });
});

describe("overrunPercent — HALF_UP_2((P − B_L) × 100 / B_L)", () => {
  it("§1.10: 2 300 000 trên 1 760 000 = 30,68 %; ngân sách 0 / chưa có giá → null", () => {
    expect(overrunPercent(2_300_000, 1_760_000)).toBe(30.68);
    expect(overrunPercent(1_900_000, 1_760_000)).toBe(7.95);
    expect(overrunPercent(1, 0)).toBeNull();
    expect(overrunPercent(null, 1_760_000)).toBeNull();
  });
});

describe("approvalCovers — §1.10 'an approval covers a booking'", () => {
  const booking = { carrierId: "car-ghn", price: 2_300_000, budget: 1_760_000 };

  it("đã duyệt, cùng hãng, cùng ngân sách, giá không cao hơn → cho đặt", () => {
    expect(approvalCovers(review(), booking)).toBe(true);
    expect(approvalCovers(review(), { ...booking, price: 2_000_000 })).toBe(true);
  });

  it("hãng khác, giá cao hơn, hàng trên xe đã đổi (ngân sách khác), hết dùng được, chưa duyệt → không", () => {
    expect(approvalCovers(review(), { ...booking, carrierId: "car-vtp" })).toBe(false);
    expect(approvalCovers(review(), { ...booking, price: 2_300_001 })).toBe(false);
    expect(approvalCovers(review(), { ...booking, budget: 1_800_000 })).toBe(false);
    expect(approvalCovers(review({ usable: false }), booking)).toBe(false);
    expect(approvalCovers(review({ status: "REQUESTED" }), booking)).toBe(false);
  });
});

describe("freightPanelState — chữ và nút của khối ngân sách", () => {
  const at = (price: number | null, b = budget()) =>
    freightPanelState(b, { carrierId: "car-ghn", price });

  it("NONE / PARTIAL → không kiểm; chưa nhập giá → nhắc nhập; dưới ngưỡng → đặt luôn", () => {
    // BE cũ không gửi freightCheck → suy từ tình trạng ngân sách
    expect(
      at(2_300_000, budget({ budgetStatus: "NONE", freightBudget: null, freightCheck: null })),
    ).toBe("skipped");
    expect(at(2_300_000, budget({ budgetStatus: "PARTIAL", freightCheck: null }))).toBe("skipped");
    expect(
      at(2_300_000, budget({ budgetStatus: "PARTIAL", freightCheck: "SKIPPED_INCOMPLETE_BUDGET" })),
    ).toBe("skipped");
    expect(at(null)).toBe("noPrice");
    expect(at(1_935_999)).toBe("within");
  });

  it("vượt ngưỡng: chưa xin → gửi duyệt; đang chờ → chờ; có lần duyệt cho phép → đặt được", () => {
    expect(at(1_936_000)).toBe("needsRequest");
    expect(at(1_936_000, budget({ pendingReview: review({ status: "REQUESTED" }) }))).toBe(
      "pending",
    );
    expect(at(2_300_000, budget({ approvedReviews: [review()] }))).toBe("covered");
    // Lần duyệt cũ cho giá thấp hơn không phủ giá mới
    expect(at(2_400_000, budget({ approvedReviews: [review()] }))).toBe("needsRequest");
  });

  it("freightCheck của BE thắng; vắng / mã lạ → suy từ tình trạng ngân sách", () => {
    expect(freightCheckOf({ budgetStatus: "FULL", freightCheck: "SKIPPED_NO_BUDGET" })).toBe(
      "SKIPPED_NO_BUDGET",
    );
    expect(freightCheckOf({ budgetStatus: "FULL" })).toBe("CHECKED");
    expect(freightCheckOf({ budgetStatus: "PARTIAL", freightCheck: "UNKNOWN" })).toBe(
      "SKIPPED_INCOMPLETE_BUDGET",
    );
    expect(freightCheckOf({ budgetStatus: null })).toBe("SKIPPED_NO_BUDGET");
  });

  it("ô giá rỗng → null; chuỗi chữ số → số", () => {
    expect(typedPrice("")).toBeNull();
    expect(typedPrice(undefined)).toBeNull();
    expect(typedPrice("1900000")).toBe(1_900_000);
  });
});
