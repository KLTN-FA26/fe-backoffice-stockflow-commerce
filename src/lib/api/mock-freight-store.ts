/**
 * Mock phí vận chuyển theo ngân sách xe (QUYET-DINH VC-11 … VC-15; HOP-DONG-API §3.2, §3.4) — tham số, yêu cầu duyệt vượt
 * ngân sách và giá đặt xe đã lưu. Chỉ dùng khi USE_MOCK=true. Số liệu suy từ chuyến mock (số kiện trên biên bản), không bịa
 * từng bản ghi:
 * ASSUMPTION (HOP-DONG-API §1.9): mỗi thùng của chuyến mock có ngân sách 11.000 ₫ (b_B của ví dụ §1.13) — đơn mock không có
 * báo giá đã gửi nên không có `freight_budget_per_carton` thật.
 */

import { FREIGHT_OVERRUN_REVIEW_STATUS as S } from "@/constants/statuses";

import type { FreightOverrunReviewStatus } from "@/constants/statuses";

/** §1.13: b_B = 11 000 ₫ / thùng. */
const MOCK_BUDGET_PER_CARTON = 11_000;
const HUNDRED = 100;

export interface MockBudgetSetting {
  contingencyPercent: number;
  overrunThresholdPercent: number;
  version: number;
  updatedAt: string | null;
  updatedByName: string | null;
}

export interface MockReview {
  id: string;
  requestId: string;
  status: FreightOverrunReviewStatus;
  loadId: string;
  loadCode: string;
  warehouseId: string;
  warehouseName: string | null;
  carrierId: string;
  carrierName: string | null;
  priceExclVat: number;
  priceSource: "CARRIER_ESTIMATE" | "DISPATCHER";
  freightBudget: number;
  thresholdPercent: number;
  requestNote: string;
  requestedAt: string;
  requestedBy: string;
  requestedByName: string;
  decidedAt: string | null;
  decidedBy: string | null;
  decidedByName: string | null;
  decisionNote: string | null;
  version: number;
}

export interface MockBookedPrice {
  loadCode: string;
  cartons: number;
  bookedPrice: number;
  bookedPriceSource: "CARRIER_ESTIMATE" | "DISPATCHER";
  bookedPriceAt: string;
  freightBudget: number;
  freightBudgetStatus: "FULL";
  overrunThresholdPercent: number;
  overrunReviewId: string | null;
  /** §1.9 review fix 2026-12-01: mock trips are all fully budgeted, so always checked. */
  freightCheck: "CHECKED";
}

export const freightMock = {
  budget: {
    // V20270203000100: 10 % / 10 % (VC-4, VC-12)
    contingencyPercent: 10,
    overrunThresholdPercent: 10,
    version: 0,
    updatedAt: null,
    updatedByName: null,
  } as MockBudgetSetting,
  budgetChanges: [] as Record<string, unknown>[],
  consolidation: {
    // V20270203000110: mặc định tắt (VC-13)
    consolidationAllowed: false,
    version: 0,
    updatedAt: null as string | null,
    updatedByName: null as string | null,
  },
  consolidationChanges: [] as Record<string, unknown>[],
  reviews: new Map<string, MockReview>(),
  booked: new Map<string, MockBookedPrice>(),
};

export const budgetOfCartons = (cartons: number) => cartons * MOCK_BUDGET_PER_CARTON;

/** §1.10: cần duyệt ⇔ P × 100 ≥ B_L × (100 + t), bằng ngưỡng cũng cần. */
export function overrunNeeded(price: number, budget: number, threshold: number): boolean {
  return price > 0 && price * HUNDRED >= budget * (HUNDRED + threshold);
}

export const overrunPercentOf = (price: number, budget: number): number | null =>
  budget === 0 ? null : Math.round(((price - budget) * HUNDRED * HUNDRED) / budget) / HUNDRED;

export const approvalLimitOf = (budget: number, threshold: number) =>
  Math.round((budget * (HUNDRED + threshold)) / HUNDRED);

/** §1.10 "an approval covers a booking": đã duyệt, cùng hãng, cùng ngân sách, giá không cao hơn. */
export function coveringReview(
  loadId: string,
  carrierId: string,
  price: number,
  budget: number,
): MockReview | undefined {
  return [...freightMock.reviews.values()].find(
    (r) =>
      r.loadId === loadId &&
      r.status === S.APPROVED &&
      r.carrierId === carrierId &&
      r.freightBudget === budget &&
      price <= r.priceExclVat,
  );
}

export function reviewView(review: MockReview) {
  return {
    ...review,
    budgetStatus: "FULL",
    overrunPercent: overrunPercentOf(review.priceExclVat, review.freightBudget),
    approvalLimit: approvalLimitOf(review.freightBudget, review.thresholdPercent),
    orders: [],
    usable: review.status === S.APPROVED,
  };
}

/** Các trường F4 của chuyến (VC-11): giá đặt đã lưu, vắng khi chưa đặt / đặt trước khi áp dụng. */
export function bookedPriceFields(loadId: string) {
  const booked = freightMock.booked.get(loadId);
  if (!booked) return {};
  const { loadCode: _loadCode, cartons: _cartons, ...fields } = booked;
  return fields;
}

/**
 * Đặt xe hãng không có API (VC-11, §1.10): giá đã thoả thuận bắt buộc; vượt ngân sách từ ngưỡng trở lên mà không có lần
 * duyệt cho phép → 409 FREIGHT_OVERRUN_APPROVAL_REQUIRED. Hợp lệ → lưu giá đặt.
 */
export function checkManualFreight(
  load: { loadId: string; code: string },
  cartons: number,
  carrierId: string,
  agreedPrice: unknown,
): { refusal: "required" | "overrun" } | { ok: true } {
  if (typeof agreedPrice !== "number" || !(agreedPrice >= 0)) return { refusal: "required" };
  const budget = budgetOfCartons(cartons);
  const threshold = freightMock.budget.overrunThresholdPercent;
  const covering = coveringReview(load.loadId, carrierId, agreedPrice, budget);
  if (overrunNeeded(agreedPrice, budget, threshold) && !covering) return { refusal: "overrun" };
  freightMock.booked.set(load.loadId, {
    loadCode: load.code,
    cartons,
    bookedPrice: agreedPrice,
    bookedPriceSource: "DISPATCHER",
    bookedPriceAt: new Date().toISOString(),
    freightBudget: budget,
    freightBudgetStatus: "FULL",
    overrunThresholdPercent: threshold,
    overrunReviewId: covering?.id ?? null,
    freightCheck: "CHECKED",
  });
  return { ok: true };
}
