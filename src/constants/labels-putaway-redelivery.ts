/**
 * Nhãn của màn thực hiện cất hàng (sơ đồ kho + danh sách LPN chọn ô kệ, 2026-12-02). Khu "Đơn hàng đang tạm giữ" + panel
 * LPN của màn lập chuyến bỏ ngày 03/12/2026: hàng bên vận chuyển hoàn về chờ giao lại ở khu xuất hoặc vào cách ly, không cất lên kệ.
 */

/** Trạng thái một dòng LPN trên màn thực hiện cất hàng (server + thao tác đang chạy). */
export const PUTAWAY_ROW_STATES = {
  WAITING: "Chờ cất",
  PROCESSING: "Đang xử lý",
  PLACED: "Đã cất",
  FAILED: "Lỗi",
  RETURNED: "Trả về hàng chờ",
} as const;

export const PUTAWAY_EXECUTE_LABELS = {
  pageTitle: "Thực hiện cất hàng",
  mapTitle: "Sơ đồ kho",
  listTitle: "Danh sách LPN cần cất",
  listDescription:
    "Mỗi thùng đã được gợi ý một ô kệ còn đủ chỗ (đã trừ chỗ giữ cho các thùng khác). Đổi ô kệ trong danh sách nếu cần.",
  columns: {
    lpn: "Mã LPN",
    item: "SKU · lô",
    status: "Trạng thái",
    bin: "Ô kệ đích",
    remaining: "Sức chứa còn lại",
    action: "Hành động",
  },
  binLabel: (lpn: string) => `Ô kệ đích cho ${lpn}`,
  binPlaceholder: "Chọn ô kệ",
  binSearch: "Tìm ô kệ",
  binEmpty: "Không có ô kệ phù hợp",
  noBin: "Không có ô kệ hợp lệ còn đủ chỗ cho thùng này.",
  overflow: "khu tràn (không ô kệ nào nhận)",
  // Đơn vị thể tích theo BE (m³, docs 06 BR-01)
  volume: (value: string) => `${value} m³`,
  optionLabel: (code: string, free: string) => `${code} · còn ${free} m³`,
  /** Thể tích thùng; chỗ trống của ô kệ đã ghi trong ô chọn bên cạnh. */
  cartonVolume: (carton: string) => `Thùng ${carton} m³`,
  // Kích thước thùng lấy từ kết quả xếp thử ô kệ đang chọn (BE chưa trả trong chuyến)
  cartonSize: (l: number, w: number, h: number) => `${l} × ${w} × ${h} mm`,
  cartonSizeTitle: "Dài × rộng × cao của thùng",
  unknown: "—",
  putAway: "Cất hàng",
  putAwayOf: (lpn: string) => `Cất thùng ${lpn}`,
  retry: "Thử lại",
  putAll: "Cất toàn bộ",
  puttingAll: (done: number, total: number) => `Đang cất ${done}/${total}…`,
  progress: (placed: number, total: number) => `Đã cất ${placed}/${total}`,
  resultOk: (count: number) => `Đã cất ${count} thùng.`,
  resultFailed: (count: number) =>
    `${count} thùng chưa cất được — sửa ô kệ hoặc bấm "Cất toàn bộ" để thử lại các thùng còn lại.`,
  placed: (lpn: string, bin: string) => `Đã cất ${lpn} vào ${bin}`,
  loadOptionsFailed: "Không tải được danh sách ô kệ — thử tải lại.",
  orderStaysOnHold: "Cất hàng không đổi trạng thái đơn: đơn tạm giữ vẫn chờ Sale quyết định.",
  allDone: "Đã cất hết thùng của chuyến.",
} as const;
