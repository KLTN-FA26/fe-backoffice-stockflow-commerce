/**
 * Lỗi gộp vào báo giá và báo giá bổ sung (flow audit 2026-12-03 §4, §6) gây tải lại báo giá. Câu dự phòng theo lý do ở
 * `lib/domain/quote-supplement` (`amendmentErrorFallback`, dùng chung với trang đơn).
 */

/**
 * Lỗi dữ liệu đã cũ của gộp / bổ sung → tải lại báo giá (yêu cầu gộp đã được xử lý ở nơi khác, báo giá vừa đổi, đơn
 * không còn sửa được bằng báo giá bổ sung).
 */
export const QUOTE_AMENDMENT_STALE_CODES = [
  "QUOTE_MERGE_TARGET_INVALID",
  "QUOTE_MERGE_TARGET_CHANGED",
  "QUOTE_MERGE_ASK_NOT_PENDING",
  "QUOTE_MERGE_CONVERT_FIRST",
  "QUOTE_LEGACY_NO_MERGE",
  "QUOTE_SUPPLEMENT_NOT_ALLOWED",
] as const;
