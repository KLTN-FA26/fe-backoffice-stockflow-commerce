/**
 * Đường dẫn BE của tham số vận chuyển (QUYET-DINH VC-13). BE #569 bỏ ngân sách chuyến, duyệt vượt ngân sách, ngưỡng và báo
 * cáo lãi lỗ — chỉ còn công tắc ghép đơn. File riêng, import thẳng `@/constants/freight`. Nhãn ở `labels-freight.ts`, giới
 * hạn ở `numbers.ts`.
 */

/** Đường dẫn BE (axios đã có tiền tố `/api/v1`). */
export const FREIGHT_API = {
  /** S1, S2 — % dự phòng của ước tính vận chuyển báo giá (VC-14; BE bỏ ngưỡng duyệt vượt ngân sách). */
  budgetSetting: "/freight-settings/budget",
  /** S3 — nhật ký đổi % dự phòng, mới nhất trước. */
  budgetSettingChanges: "/freight-settings/budget/changes",
  /** S4, S5 — công tắc ghép đơn trên xe (VC-13). */
  consolidationSetting: "/fulfillment/consolidation-setting",
  /** S6 — nhật ký bật / tắt công tắc. */
  consolidationSettingChanges: "/fulfillment/consolidation-setting/changes",
} as const;
