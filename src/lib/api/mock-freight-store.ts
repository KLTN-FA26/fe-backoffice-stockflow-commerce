/**
 * Mock giá đặt xe, % dự phòng ước tính báo giá và công tắc ghép đơn (QUYET-DINH VC-11, VC-13, VC-14; HOP-DONG-API §3.2, §3.4; BE #569 bỏ ngân sách chuyến, duyệt
 * vượt ngân sách, % dự phòng / ngưỡng và báo cáo lãi lỗ) — chỉ dùng khi USE_MOCK=true. Giá đặt là giá đã thoả thuận chưa VAT
 * do kho nhập, lưu theo chuyến.
 */

export interface MockBookedPrice {
  bookedPrice: number;
  bookedPriceAt: string;
}

export interface MockBudgetSetting {
  contingencyPercent: number;
  version: number;
  updatedAt: string | null;
  updatedByName: string | null;
}

export const freightMock = {
  budget: {
    // V20270203000100: 10 % (VC-4); BE #569 bỏ ngưỡng duyệt vượt ngân sách
    contingencyPercent: 10,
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
  booked: new Map<string, MockBookedPrice>(),
};

/** Các trường giá của chuyến (VC-11): giá đặt đã lưu, vắng khi chưa đặt / đặt trước khi ghi giá. */
export function bookedPriceFields(loadId: string): Partial<MockBookedPrice> {
  return freightMock.booked.get(loadId) ?? {};
}

/**
 * Đặt xe (VC-11, Q8): giá đã thoả thuận bắt buộc cho mọi bên vận chuyển, số VND nguyên ≥ 0. Hợp lệ → lưu giá đặt; thiếu / sai →
 * `{ refusal: "required" }` (BE 400 `agreedPrice`).
 */
export function recordAgreedPrice(
  load: { loadId: string },
  agreedPrice: unknown,
): { refusal: "required" } | { ok: true } {
  if (typeof agreedPrice !== "number" || !Number.isInteger(agreedPrice) || agreedPrice < 0)
    return { refusal: "required" };
  freightMock.booked.set(load.loadId, {
    bookedPrice: agreedPrice,
    bookedPriceAt: new Date().toISOString(),
  });
  return { ok: true };
}
