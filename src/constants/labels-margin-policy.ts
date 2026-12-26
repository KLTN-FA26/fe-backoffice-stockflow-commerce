export const MARGIN_POLICY_LABELS = {
  title: "Chính sách biên",
  loading: "Đang tải…",
  offline: "Mất kết nối. Thay đổi chưa được lưu.",
  readOnly: "Chỉ xem",
  defaults: "Mặc định công ty",
  types: "Theo loại sản phẩm in",
  history: "Lịch sử thay đổi",
  min: "Cộng tối thiểu (%)",
  target: "Cộng mục tiêu (%)",
  step: "Bước làm tròn giá đề xuất",
  validity: "Hạn giá vốn (ngày)",
  notice: "Báo trước hết hạn (ngày)",
  digest: "Giờ gửi bản tin",
  costDue: "Hạn nhập giá vốn (giờ làm việc)",
  reviewDue: "Hạn duyệt giá (giờ làm việc)",
  note: "Ghi chú",
  updatedBy: "Người sửa",
  updatedAt: "Lúc sửa",
  edit: "Sửa",
  setPair: "Đặt khung riêng",
  editPair: "Sửa khung",
  removePair: "Bỏ khung riêng",
  removeDescription: "Loại này sẽ theo khung của công ty.",
  followsCompany: "Theo công ty",
  type: "Loại sản phẩm",
  shape: "Hình dạng",
  status: "Trạng thái",
  action: "Thao tác",
  preview: "Xem tác động",
  save: "Lưu",
  previewAgain: "Xem lại tác động",
  saved: "Đã lưu chính sách biên",
  removed: "Đã bỏ khung riêng",
  impact: "Tác động lên báo giá nháp",
  draftQuotes: "Báo giá nháp được xét",
  newlyBelowFloor: "Mức mới dưới sàn",
  noLongerBelowFloor: "Mức hết dưới sàn",
  newlyBelowSuggested: "Mức mới dưới đề xuất",
  noMove: "Không mức giá nào đổi vùng",
  firstQuotes: (n: number) => `${n} báo giá đầu`,
  quote: "Báo giá",
  customer: "Khách hàng",
  sales: "Sale",
  sku: "SKU",
  cartons: "Số thùng",
  unitPrice: "Đơn giá",
  zone: "Vùng",
  floor: "Giá sàn",
  suggested: "Giá đề xuất",
  changedAt: "Thời điểm",
  changedBy: "Người thay đổi",
  layer: "Lớp",
  subject: "Áp cho",
  field: "Mục",
  before: "Trước",
  after: "Sau",
  noBand: "Không khung riêng",
  fromCartons: (n: number) => `từ ${n.toLocaleString("vi-VN")} thùng`,
  unitDay: "ngày",
  unitHour: "giờ",
  days: (n: number) => `${n} ngày`,
  hours: (n: number) => `${n} giờ`,
  pair: (min: string, target: string) => `${min} / ${target}`,
  unknown: "—",
  empty: "Chưa có dữ liệu",
  allLayers: "Tất cả",
  fromDay: "Từ ngày",
  toDay: "Đến ngày",
  clearFilters: "Bỏ bộ lọc",
  noMatch: "Không có thay đổi khớp bộ lọc",
  noRead: "Bạn không có quyền xem chính sách biên.",
  failed: "Không tải được dữ liệu. Vui lòng thử lại.",
  fields: {
    MARKUP: "Khung cộng",
    SUGGESTED_PRICE_STEP: "Bước làm tròn",
    COST_VALIDITY_DAYS: "Hạn giá vốn",
    COST_EXPIRY_NOTICE_DAYS: "Báo trước hết hạn",
    COST_DIGEST_TIME: "Giờ gửi bản tin",
    COST_REQUEST_DUE_HOURS: "Hạn nhập giá vốn",
    PRICE_REVIEW_DUE_HOURS: "Hạn duyệt giá",
  },
} as const;

export const MARGIN_POLICY_MESSAGES = {
  percent: "Từ 0 đến 1000, tối đa 2 số lẻ.",
  order: "Cộng tối thiểu không lớn hơn mục tiêu.",
  step: "Chọn bước làm tròn.",
  validity: "Từ 1 đến 365 ngày.",
  notice: "Từ 1 đến 60 ngày.",
  hours: "Từ 1 đến 240 giờ.",
  time: "Giờ dạng HH:mm.",
  noteLength: "Ghi chú tối đa 500 ký tự.",
} as const;

/** Codes the BE answers on this page (`MarginPolicyController`); the rest show the BE's own message. */
/**
 * `MarginPolicyService` throws its refusals with an English sentence and no bundle key, so the BE's `message` is English:
 * these say it instead (field errors come translated by their code).
 */
export const MARGIN_POLICY_ERRORS = {
  OPTIMISTIC_LOCK: "Người khác vừa sửa chính sách này. Đóng rồi mở lại để xem bản mới.",
} as const;

/** The code's sentence when the BE's message is English (a Vietnamese one is shown as is). */
export const MARGIN_POLICY_REFUSALS = {
  MARGIN_POLICY_INVALID: "Chính sách chưa hợp lệ. Xem các ô được đánh dấu.",
  PRINT_PRODUCT_TYPE_NOT_FOUND: "Loại sản phẩm in không còn, đã tải lại.",
} as const;

export const PRINT_PRODUCT_SHAPE_LABELS = {
  CUP: "Ly",
  BAG: "Túi",
  BOX: "Hộp",
} as const;

export const PRINT_PRODUCT_TYPE_STATUS_LABELS = {
  ACTIVE: "Đang dùng",
  INACTIVE: "Ngừng dùng",
} as const;
