/**
 * Mock giá đặt xe và công tắc ghép đơn (QUYET-DINH VC-11, VC-13; HOP-DONG-API §3.2, §3.4; BE #569 bỏ ngân sách chuyến, duyệt
 * vượt ngân sách, ngưỡng và báo cáo lãi lỗ; % dự phòng bỏ ngày 05/12) — chỉ dùng khi USE_MOCK=true. Giá đặt là giá đã thoả thuận chưa VAT
 * do kho nhập, lưu theo chuyến.
 */

export interface MockBookedPrice {
  bookedPrice: number;
  bookedPriceAt: string;
}

export const freightMock = {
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

/** Các trường giá của chuyến cũ (VC-11, chỉ đọc sau XR-2): giá đặt đã lưu, vắng khi chưa đặt / đặt trước khi ghi giá. */
export function bookedPriceFields(loadId: string): Partial<MockBookedPrice> {
  return freightMock.booked.get(loadId) ?? {};
}
