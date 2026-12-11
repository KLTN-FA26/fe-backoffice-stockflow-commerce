/**
 * Nhãn khối "Hành trình" của chuyến (docs 09 §4.5, BR-51, BR-55; GT-16 nhập thay; hợp đồng P4): tài xế bấm mốc trên app — rời kho,
 * đã tới nơi từng lô giao, về kho; Quản lý kho nhập thay trên web khi tài xế không bấm được. Mốc cũ (đã lấy hàng / đang giao,
 * BE #569) của chuyến cũ giữ nhãn cũ, chỉ đọc.
 */

export const SHIPPING_JOURNEY_LABELS = {
  title: "Hành trình",
  description:
    "Tài xế bấm mốc trên app: rời kho, đã tới nơi từng lô giao, về kho. Mốc chỉ ghi thêm, không sửa hay xoá được; khách thấy mốc rời kho và đã tới nơi trên trang đơn.",
  empty: "Tài xế chưa bấm mốc nào.",
  list: "Mốc hành trình của chuyến",
  name: {
    DEPARTED: "Rời kho",
    ARRIVED: "Đã tới nơi",
    RETURNED: "Về kho",
    PICKED_UP: "Đã lấy hàng",
    IN_TRANSIT: "Đang giao",
    UNKNOWN: "Mốc khác",
  },
  /** Mốc cũ (BE #569): Quản lý kho ghi theo giờ bên vận chuyển báo. */
  legacy: "Mốc cũ",
  onBehalf: "Nhập thay",
  recordedBy: "Người ghi",
  recordedAt: "Lúc",
  carrierReportedAt: "Bên vận chuyển báo lúc",
  note: "Lý do",
  add: "Nhập thay mốc",
  dialog: {
    title: "Nhập thay mốc hành trình",
    description:
      "Dùng khi tài xế không bấm được trên app. Mốc ghi rõ là nhập thay, kèm tên bạn và lý do; không sửa hay xoá được.",
    milestone: "Mốc",
    note: "Lý do nhập thay",
    notePlaceholder: "Vd: app của tài xế mất sóng, tài xế gọi báo đã rời kho lúc 8:15",
    submit: "Lưu mốc",
    none: "Lúc này chưa có mốc nào nhập thay được.",
    returnedHint: "Về kho đóng chuyến (Đã về kho): xe và tài xế rảnh lại để phân chuyến mới.",
  },
  /** Chuyến đã về kho (COMPLETED, BR-55). */
  completedAt: "Về kho lúc",
  completedBy: "Người xác nhận về kho",
} as const;

/** Mã lỗi BE của mốc hành trình (hợp đồng P4 §Lỗi). `TRIP_SHIPMENTS_PENDING` có câu kèm danh sách lô ở `journey-errors.ts`. */
export const SHIPPING_JOURNEY_ERROR_MESSAGES = {
  TRIP_NOT_DEPARTED:
    "Chuyến chưa có mốc Rời kho — nhập Rời kho trước rồi mới ghi Đã tới nơi hoặc Về kho.",
  TRIP_SHIPMENTS_PENDING: "Còn lô giao chưa có kết quả giao — chưa về kho được.",
  SHIPMENT_NOT_ON_TRIP: "Lô giao này không thuộc chuyến.",
  SHIPMENT_ALREADY_SETTLED: "Lô giao đã có kết quả giao — không ghi Đã tới nơi nữa.",
} as const;

/** "Về kho" bị chặn, BE nêu các lô còn `HANDED_OVER` (`details.shipmentCodes`). */
export const SHIPPING_JOURNEY_PENDING_MESSAGE = (codes: string) =>
  `Còn lô giao chưa có kết quả giao: ${codes} — chưa về kho được.`;

export const SHIPPING_JOURNEY_TOAST_MESSAGES = {
  journeyRecorded: "Đã nhập thay mốc hành trình",
} as const;
