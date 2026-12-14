/**
 * Quản lý kho sửa kết quả giao (P6 — docs 09 §4.3 bước 10, §5.1; 21 §4.4, BR-19; hợp đồng `plan-giao-hang/P6-api-contract.md`):
 * hộp thoại "Sửa kết quả giao" (kết quả mới, từng thùng, sự cố, lý do, 1–5 file, xem trước số thùng nhận), lịch sử sửa, huỷ /
 * sửa thùng của sự cố vận chuyển. Bản ghi giao của tài xế không đổi — lịch sử sửa nằm riêng.
 *
 * Tầng thấp nhất: chỉ import trong `constants/`.
 */

/** Trạng thái lô trước / sau một lần sửa (`corrections[].fromStatus` / `toStatus`, `deliveryRecord.current.status`). */
export const OUTCOME_STATUS_LABELS: Readonly<Record<string, string>> = {
  DELIVERED: "Đã giao",
  DELIVERED_WITH_EXCEPTIONS: "Đã giao, có ngoại lệ",
  DELIVERY_FAILED: "Giao thất bại",
};

export const OUTCOME_CORRECTION_LIMITS = { reasonMax: 500 } as const;

/** Hộp thoại "Sửa kết quả giao". */
export const OUTCOME_CORRECTION_DIALOG_LABELS = {
  title: "Sửa kết quả giao",
  description:
    "Bản ghi giao của tài xế giữ nguyên; lần sửa lưu riêng kèm lý do, file chứng cứ, người sửa và thời điểm.",
  current: "Kết quả hiện hành",
  result: "Sửa thành",
  received: "Số thùng nhận",
  receivedChange: (before: number, after: number) => `${before} → ${after}`,
  evidenceHint: "1–5 file PDF hoặc ảnh chứng minh lần sửa; sửa thành đã giao thì lưu làm POD.",
  invoiceIncrease:
    "Số thùng nhận tăng: hoá đơn nháp lập lại theo số mới; hoá đơn đã phát hành thì hệ thống tạo nháp điều chỉnh tăng phần chênh cho Kế toán.",
  invoiceDecrease:
    "Số thùng nhận giảm: hoá đơn nháp lập lại (hoặc huỷ khi không còn thùng nhận); hoá đơn đã phát hành thì hệ thống tạo nháp điều chỉnh giảm cho Kế toán.",
  submit: "Lưu kết quả mới",
  waiting: "Đợi các file tải lên xong rồi mới lưu.",
} as const;

/** Lịch sử sửa kết quả giao trên trang lô (`ShipmentResponse.corrections[]`, mới nhất trước). */
export const OUTCOME_CORRECTION_HISTORY_LABELS = {
  title: "Lịch sử sửa kết quả giao",
  change: (from: string, to: string) => `${from} → ${to}`,
  received: (before: number, after: number) => `Thùng nhận ${before} → ${after}`,
  cartonsChanged: "Sửa kết quả từng thùng",
  by: (name: string) => `bởi ${name}`,
  why: "Lý do sửa",
  failureReason: "Lý do giao thất bại",
  noFiles: "Lần sửa này không có file (trước quy định bắt buộc chứng cứ).",
} as const;

/** Khối "Kết quả giao": kết quả hiện hành (sau các lần sửa) làm tiêu đề, bản ghi của tài xế bên dưới. */
export const OUTCOME_CURRENT_LABELS = {
  current: "Kết quả hiện hành",
  corrected: "Đã sửa",
  driverResult: "Kết quả tài xế ghi",
} as const;

/** Lỗi ô của hộp thoại sửa kết quả (luật dùng chung với nhập thay — `DELIVERY_RECORD_FIELD_MESSAGES`). */
export const OUTCOME_CORRECTION_FIELD_MESSAGES = {
  resultNotAllowed: "Không sửa được sang kết quả này",
  reasonRequired: "Nhập lý do sửa",
  nothingChanged: "Kết quả từng thùng giống kết quả hiện hành — đổi ít nhất một thùng",
} as const;

/** Mã lỗi BE của P6 (hợp đồng §Lỗi). Thêm vào `SHIPPING_ERROR_MESSAGES`. */
export const OUTCOME_CORRECTION_ERROR_MESSAGES = {
  DELIVERY_CORRECTION_ORDER_COMPLETED:
    "Đơn đã hoàn tất hoặc đã đóng — không sửa kết quả giao được nữa.",
  DELIVERY_CORRECTION_RETURNED_CARTON:
    "Thùng đã nhập phiếu Hàng hoàn (hàng đang ở kho) — không sửa thành “Nhận” được.",
  DELIVERY_CORRECTION_NOTHING_CHANGED: "Kết quả mới giống kết quả hiện hành — không có gì để sửa.",
  DELIVERY_CORRECTION_NOT_ALLOWED:
    "Lô chưa có kết quả giao hoặc hàng đã hoàn về kho — không sửa kết quả được.",
} as const;

/** Câu có danh sách thùng BE nêu (`details.packageIds`). */
export const OUTCOME_CORRECTION_DETAIL_MESSAGES = {
  returnedCartons: (codes: string) => `Thùng đã nhập Hàng hoàn: ${codes}.`,
} as const;

/** Huỷ sự cố / sửa thùng của sự cố trên trang chuyến (hợp đồng P6 §Sự cố). */
export const INCIDENT_MANAGE_LABELS = {
  cancel: "Huỷ sự cố",
  cancelTitle: "Huỷ sự cố vận chuyển",
  cancelDescription:
    "Sự cố đã huỷ vẫn giữ trong hồ sơ, ghi rõ đã huỷ. Thùng thiếu / hư mất sự cố phủ thì hệ thống từ chối.",
  cancelReason: "Lý do huỷ",
  editPackages: "Sửa thùng",
  editTitle: "Sửa thùng của sự cố",
  editDescription: "Chọn lại các thùng bị mất / hư của sự cố này (ít nhất 1 thùng).",
  submit: "Lưu thùng",
  actions: (n: number) => `Thao tác sự cố ${n}`,
} as const;

export const OUTCOME_CORRECTION_TOAST_MESSAGES = {
  incidentCancelled: "Đã huỷ sự cố vận chuyển",
  incidentPackagesUpdated: "Đã sửa thùng của sự cố",
} as const;
