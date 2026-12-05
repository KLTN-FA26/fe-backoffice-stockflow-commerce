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
/** Nguồn toạ độ khi chọn gợi ý Goong (`geoSource`, BE `GeoPoint.Source`). */
export const ADDRESS_GEO_SOURCE = "GOONG" as const;
/** Hợp đồng Goong 04/12: người dùng kéo / đặt ghim trên bản đồ. */
export const ADDRESS_PIN_SOURCE = "PIN" as const;
export const ADDRESS_GEO_SOURCES = [ADDRESS_GEO_SOURCE, ADDRESS_PIN_SOURCE] as const;
export type AddressGeoSource = (typeof ADDRESS_GEO_SOURCES)[number];

/** Bản đồ Goong Maps JS: style web công khai, khung mặc định (TP.HCM) khi chưa có điểm. */
export const ADDRESS_MAP = {
  style: "https://tiles.goong.io/assets/goong_map_web.json",
  defaultCenter: [106.7, 10.78] as [number, number],
  defaultZoom: 10,
  pointZoom: 15,
} as const;

export const ADDRESS_MAP_LABELS = {
  region: "Bản đồ",
  failed: "Lỗi bản đồ",
  retry: "Thử lại",
} as const;

/**
 * Ghim của một địa chỉ trong sổ (18 BR-13; phí theo km cần toạ độ điểm giao — không có thì BE trả `NO_DESTINATION`):
 * nhãn ≤ 3 chữ trên từng lựa chọn của ô chọn địa chỉ, và lối ghim ngay cho địa chỉ chưa ghim.
 */
export const ADDRESS_PIN_LABELS = {
  pinned: "Đã ghim",
  unpinned: "Chưa ghim",
  pinNow: "Ghim ngay",
  /** Gợi ý dưới bản đồ trong hộp địa chỉ: bấm lên bản đồ (hoặc kéo ghim) để đặt điểm. */
  mapHint: "Bấm để ghim",
} as const;

export const ADDRESS_SUGGESTION_LABELS = {
  /** Dòng trạng thái dưới ô địa chỉ — 18 BR-13, chữ nguyên văn của tài liệu. */
  located: "Đã xác định vị trí trên bản đồ",
  notLocated: "Chưa xác định vị trí trên bản đồ",
  searching: "Đang tìm gợi ý…",
  /** Tiêu đề danh sách gợi ý (screen reader). */
  listLabel: "Gợi ý địa chỉ",
} as const;
