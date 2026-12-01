/**
 * Gợi ý địa chỉ khi gõ (Goong, qua máy chủ — kltn-docs 18 BR-13): ô địa chỉ gợi ý từ ký tự thứ 3; chọn một gợi ý thì lưu
 * toạ độ; gõ tay vẫn lưu được (không có toạ độ). Không bao giờ báo lỗi vì Goong — chỉ dòng trạng thái trung tính.
 */

/** 18 BR-13: gợi ý từ ký tự thứ 3 (sau khi bỏ khoảng trắng đầu / cuối). */
export const ADDRESS_SUGGESTION_MIN_CHARS = 3;
/** 18 BR-13: chỉ tìm khi người dùng ngừng gõ một nhịp (debounce), như ô tìm của danh sách (api-conventions §9). */
export const ADDRESS_SUGGESTION_DEBOUNCE_MS = 300;
/** Cache gợi ý phía trình duyệt — ngắn như cache Redis của BE (10 phút); chữ gõ lại trong lúc đó không gọi lại BE. */
export const ADDRESS_SUGGESTION_CACHE = { staleTime: 5 * 60_000, gcTime: 10 * 60_000 } as const;
/** Nguồn toạ độ duy nhất BE nhận (`geoSource`, BE `GeoPoint.Source`). */
export const ADDRESS_GEO_SOURCE = "GOONG" as const;

export const ADDRESS_SUGGESTION_LABELS = {
  /** Dòng trạng thái dưới ô địa chỉ — 18 BR-13, chữ nguyên văn của tài liệu. */
  located: "Đã xác định vị trí trên bản đồ",
  notLocated: "Chưa xác định vị trí trên bản đồ",
  searching: "Đang tìm gợi ý…",
  /** Tiêu đề danh sách gợi ý (screen reader). */
  listLabel: "Gợi ý địa chỉ",
} as const;
