/**
 * Kết quả giao từng shipment và từng thùng, sự cố vận chuyển (P5 — docs 09 §4.3, §5.1, BR-50, BR-52, BR-53, GT-16; hợp đồng
 * `plan-giao-hang/P5-api-contract.md`). Tài xế ghi trên app; Quản lý kho xem lại trên trang lô giao và **nhập thay** khi tài xế
 * không dùng được app. Lý do `LOST` / `DAMAGED` / `LATE` chỉ còn ở dữ liệu cũ (hiện nhãn, không mời chọn).
 *
 * Tầng thấp nhất: chỉ import trong `constants/`.
 */

import { ORDER_DELIVERY_FAILURE_LABELS } from "./labels-order";

/** `DeliveryRecordRequest.result`. */
export const DELIVERY_RESULTS = ["DELIVERED", "DELIVERED_WITH_EXCEPTIONS", "FAILED"] as const;
export type DeliveryResult = (typeof DELIVERY_RESULTS)[number];

/** Lý do giao thất bại ghi mới (BE 400 `DELIVERY_REASON_RETIRED` với LOST / DAMAGED / LATE). `OTHER` bắt buộc ghi chú. */
export const DELIVERY_RECORD_FAILURE_REASONS = [
  "CUSTOMER_ABSENT",
  "REFUSED",
  "WRONG_ADDRESS",
  "VEHICLE_ISSUE",
  "OTHER",
] as const;
export type DeliveryRecordFailureReason = (typeof DELIVERY_RECORD_FAILURE_REASONS)[number];

/** Kết quả một thùng (BR-52). */
export const CARTON_OUTCOMES = ["RECEIVED", "REFUSED", "MISSING"] as const;
export type CartonOutcome = (typeof CARTON_OUTCOMES)[number];

/** Tiêu chí từ chối thùng (GT-10, BR-52; bỏ `CUSTOMER_OTHER` 11/12/2026). */
export const CARTON_REFUSAL_REASONS = ["WET", "TORN", "CRUSHED", "WRONG_ITEM"] as const;
export type CartonRefusalReason = (typeof CARTON_REFUSAL_REASONS)[number];

/** Từ chối do hư bên ngoài — cùng thùng thiếu, bắt buộc có sự cố vận chuyển (BR-53). */
export const DAMAGE_REFUSAL_REASONS: readonly string[] = ["WET", "TORN", "CRUSHED"];

/** Loại sự cố vận chuyển (BR-53). */
export const INCIDENT_TYPES = ["LOST", "DAMAGED", "OTHER"] as const;
export type IncidentType = (typeof INCIDENT_TYPES)[number];

/** `kind` khi xin đường tải file của kết quả giao. */
export const DELIVERY_UPLOAD_KINDS = ["POD", "FAILURE_EVIDENCE", "REFUSAL", "INCIDENT"] as const;
export type DeliveryUploadKind = (typeof DELIVERY_UPLOAD_KINDS)[number];

/** Giới hạn của hợp đồng P5 (BE kiểm lại). */
export const DELIVERY_RECORD_LIMITS = {
  filesMin: 1,
  filesMax: 5,
  reservationMax: 1000,
  failureNoteMax: 500,
  cartonNoteMax: 500,
  incidentCauseMax: 1000,
  onBehalfNoteMax: 500,
} as const;

export const DELIVERY_RESULT_LABELS = {
  DELIVERED: "Đã giao",
  DELIVERED_WITH_EXCEPTIONS: "Đã giao, có ngoại lệ",
  FAILED: "Giao thất bại",
  UNKNOWN: "Không rõ",
} as const;

/** Nhãn đọc của mọi lý do giao thất bại, gồm lý do cũ chỉ còn ở dữ liệu trước P5. Mã lạ → hiện nguyên mã. */
export const DELIVERY_FAILURE_REASON_LABELS: Readonly<Record<string, string>> = {
  ...ORDER_DELIVERY_FAILURE_LABELS,
  LATE: "Giao trễ",
};

export const CARTON_OUTCOME_LABELS = {
  RECEIVED: "Nhận",
  REFUSED: "Từ chối",
  MISSING: "Thiếu",
  UNKNOWN: "Không rõ",
} as const;

export const CARTON_REFUSAL_REASON_LABELS: Readonly<Record<string, string>> = {
  WET: "Ướt",
  TORN: "Rách",
  CRUSHED: "Móp, bẹp",
  WRONG_ITEM: "Sai hàng",
};

export const INCIDENT_TYPE_LABELS: Readonly<Record<string, string>> = {
  LOST: "Mất hàng",
  DAMAGED: "Hư hàng",
  OTHER: "Khác",
};

/** Khối "Kết quả giao" + bảng từng thùng trên trang lô giao. */
export const DELIVERY_RECORD_LABELS = {
  title: "Kết quả giao",
  byDriver: "Tài xế ghi",
  onBehalf: "Nhập thay",
  onBehalfNote: "Lý do nhập thay",
  result: "Kết quả",
  recordedBy: "Người ghi",
  recordedAt: "Lúc ghi",
  deliveredOn: "Ngày giao",
  reservation: "Bảo lưu của khách",
  failureReason: "Lý do giao thất bại",
  failureNote: "Ghi chú",
  podFiles: "Biên bản giao nhận (POD)",
  evidenceFiles: "Ảnh giao thất bại",
  tally: (received: number, refused: number, missing: number) =>
    `Nhận ${received} · Từ chối ${refused} · Thiếu ${missing} thùng`,
  download: (fileName: string) => `Tải xuống “${fileName}”`,
  downloadFailed: "Không mở được file để tải xuống. Thử lại.",
  cartons: {
    title: "Từng thùng",
    label: "Mã thùng",
    lpn: "LPN",
    product: "SKU / sản phẩm",
    outcome: "Kết quả",
    refusalReason: "Lý do từ chối",
    note: "Ghi chú",
    photos: "Ảnh",
  },
} as const;

/** Hộp thoại "Nhập thay kết quả giao" (GT-16) — cùng ô và điều kiện như tài xế ghi trên app. */
export const DELIVERY_RECORD_DIALOG_LABELS = {
  action: "Nhập thay kết quả giao",
  title: "Nhập thay kết quả giao",
  description:
    "Dùng khi tài xế không ghi được trên app. Kết quả ghi rõ là nhập thay, kèm tên bạn và lý do; mỗi lô chỉ ghi một lần.",
  result: "Kết quả",
  pod: "Biên bản giao nhận (POD)",
  podHint: "Ảnh hoặc PDF biên bản giao nhận khách đã ký.",
  reservation: "Bảo lưu của khách",
  reservationPlaceholder: "Nội dung khách ghi trên biên bản (nếu có)",
  failureReason: "Lý do giao thất bại",
  failureNote: "Ghi chú",
  failureNoteHint: "Bắt buộc khi lý do là “Lý do khác”.",
  evidence: "Ảnh giao thất bại",
  evidenceHint: "Ảnh chụp tại điểm giao.",
  cartons: "Từng thùng",
  cartonsHint: "Mặc định mọi thùng được nhận; chọn Từ chối (lý do + ảnh) hoặc Thiếu.",
  cartonsRefusedHint: "Khách từ chối mọi thùng: chọn lý do và chụp ảnh từng thùng.",
  cartonsLoading: "Đang tải các thùng của lô…",
  cartonsFailed: "Không tải được các thùng của lô.",
  refusalReason: "Lý do từ chối",
  photos: "Ảnh thùng",
  note: "Ghi chú",
  tally: (received: number, refused: number, missing: number) =>
    `Nhận ${received} · Từ chối ${refused} · Thiếu ${missing}`,
  incidents: "Sự cố vận chuyển",
  incidentsHint: (codes: string) => `Cần sự cố cho các thùng thiếu / hư: ${codes}.`,
  addIncident: "Thêm sự cố",
  removeIncident: (n: number) => `Bỏ sự cố ${n}`,
  incident: (n: number) => `Sự cố ${n}`,
  onBehalfNote: "Lý do nhập thay",
  onBehalfNotePlaceholder: "Vd: điện thoại tài xế hỏng, tài xế gửi ảnh biên bản qua Zalo",
  submit: "Lưu kết quả",
  waiting: "Đợi các file tải lên xong rồi mới lưu.",
} as const;

/** Sự cố vận chuyển trên trang chuyến + hộp thoại "Ghi sự cố" (BR-53). */
export const TRANSPORT_INCIDENT_LABELS = {
  title: "Sự cố vận chuyển",
  description:
    "Hồ sơ mất / hư hàng trên đường. Trách nhiệm tài xế và bảo hiểm xử lý ngoài hệ thống; khách không thấy sự cố.",
  empty: "Chưa có sự cố nào.",
  add: "Ghi sự cố",
  type: "Loại",
  cause: "Nguyên nhân",
  causePlaceholder: "Vd: thùng rơi khi xe phanh gấp, ướt do mưa",
  cartons: "Thùng",
  shipment: "Lô giao",
  photos: "Ảnh",
  recordedBy: "Người ghi",
  byManager: "Quản lý kho ghi",
  cancelled: "Đã huỷ",
  dialogTitle: "Ghi sự cố vận chuyển",
  dialogDescription:
    "Chọn các thùng bị mất / hư trên đường. Sự cố ghi rõ người ghi và lúc ghi, không sửa được.",
  submit: "Lưu sự cố",
} as const;

/** Lỗi ô của hộp thoại nhập thay kết quả / ghi sự cố. */
export const DELIVERY_RECORD_FIELD_MESSAGES = {
  resultRequired: "Chọn kết quả",
  podRequired: "Tải lên 1–5 file biên bản giao nhận",
  evidenceRequired: "Tải lên 1–5 ảnh giao thất bại",
  reasonRequired: "Chọn lý do",
  noteRequiredForOther: "Lý do khác phải ghi chú rõ",
  cartonsIncomplete: "Ghi kết quả cho đủ mọi thùng của lô",
  exceptionShape: "Có ngoại lệ thì phải có thùng nhận và thùng từ chối / thiếu",
  refusedAll: "Khách từ chối cả lô: mọi thùng phải là Từ chối",
  refusalReasonRequired: "Chọn lý do từ chối",
  refusalPhotoRequired: "Chụp ít nhất 1 ảnh thùng bị từ chối",
  incidentRequired: (codes: string) => `Thùng thiếu / hư cần sự cố vận chuyển: ${codes}`,
  incidentTypeRequired: "Chọn loại sự cố",
  incidentCauseRequired: "Nhập nguyên nhân",
  incidentCartonsRequired: "Chọn ít nhất 1 thùng",
  onBehalfNoteRequired: "Nhập lý do nhập thay",
  tooLong: "Quá dài",
} as const;

/** Mã lỗi BE của P5 (hợp đồng §Lỗi). Câu kèm danh sách thùng ở `features/shipping/delivery-record-errors.ts`. */
export const DELIVERY_RECORD_ERROR_MESSAGES = {
  SHIPMENT_NOT_ARRIVED: "Lô chưa có mốc Đã tới nơi.",
  DELIVERY_CARTONS_INCOMPLETE:
    "Danh sách thùng không khớp các thùng của lô trên chuyến — tải lại rồi ghi lại.",
  DELIVERY_EXCEPTION_SHAPE:
    "Giao có ngoại lệ phải có ít nhất một thùng nhận và một thùng từ chối hoặc thiếu.",
  DELIVERY_INCIDENT_REQUIRED: "Thùng thiếu hoặc bị từ chối do hư phải có sự cố vận chuyển.",
  DELIVERY_FILES_INVALID:
    "File không hợp lệ: số file biên bản / ảnh chưa đúng, hoặc file đã hết hạn — tải lại file rồi lưu.",
  DELIVERY_REASON_RETIRED: "Lý do này không còn dùng — chọn lý do khác.",
} as const;

/** `SHIPMENT_ALREADY_SETTLED` khi ghi kết quả (cùng mã với mốc Đã tới nơi nhưng câu khác). */
export const DELIVERY_RECORD_SETTLED_MESSAGE =
  "Lô giao đã có kết quả giao — mỗi lô chỉ ghi một lần. Tải lại trang để xem kết quả.";

/** Câu có danh sách thùng BE nêu (`details`). */
export const DELIVERY_RECORD_DETAIL_MESSAGES = {
  cartonsMissing: (codes: string) => `Còn thiếu thùng: ${codes}.`,
  cartonsUnknown: (codes: string) => `Thùng không thuộc lô: ${codes}.`,
  incidentFor: (codes: string) => `Cần sự cố vận chuyển cho: ${codes}.`,
} as const;

export const DELIVERY_RECORD_TOAST_MESSAGES = {
  deliveryRecorded: "Đã nhập thay kết quả giao",
  incidentRecorded: "Đã ghi sự cố vận chuyển",
} as const;
