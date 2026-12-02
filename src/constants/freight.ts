/**
 * Đường dẫn BE của tham số vận chuyển (QUYET-DINH VC-13). BE #569 bỏ ngân sách chuyến, duyệt vượt ngân sách, ngưỡng và báo
 * cáo lãi lỗ — chỉ còn công tắc ghép đơn. File riêng, import thẳng `@/constants/freight`. Nhãn ở `labels-freight.ts`, giới
 * hạn ở `numbers.ts`.
 */

/** Đường dẫn BE (axios đã có tiền tố `/api/v1`). */
export const FREIGHT_API = {
  /** S4, S5 — công tắc ghép đơn trên xe (VC-13). */
  consolidationSetting: "/fulfillment/consolidation-setting",
  /** S6 — nhật ký bật / tắt công tắc. */
  consolidationSettingChanges: "/fulfillment/consolidation-setting/changes",
} as const;
