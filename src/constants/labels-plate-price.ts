export const PLATE_PRICE_LABELS = {
  title: "Bảng giá khuôn",
  loading: "Đang tải…",
  offline: "Mất kết nối — thay đổi chưa được lưu.",
  prices: "Giá một bản",
  history: "Lịch sử thay đổi",
  method: "Cách in",
  productType: "Loại sản phẩm",
  /** The method's own price: every product type without a price of its own. */
  allTypes: "Tất cả",
  unitPrice: "Đơn giá / bản",
  noPrice: "Chưa có giá",
  waiting: (sets: number) => `Chờ giá: ${sets} bộ`,
  updatedBy: "Người sửa",
  updatedAt: "Lúc sửa",
  note: "Ghi chú",
  action: "Thao tác",
  setPrice: "Đặt giá",
  editPrice: "Sửa giá",
  addTypePrice: "Thêm giá riêng",
  removePrice: "Xoá giá",
  pickType: "Chọn loại sản phẩm",
  save: "Lưu",
  saved: "Đã lưu giá khuôn",
  removed: "Đã xoá giá khuôn",
  changedAt: "Thời điểm",
  changedBy: "Người thay đổi",
  change: "Việc",
  before: "Trước",
  after: "Sau",
  unknown: "—",
  empty: "Chưa có dữ liệu",
  noRead: "Bạn không có quyền xem bảng giá khuôn.",
  failed: "Không tải được dữ liệu. Vui lòng thử lại.",
} as const;

export const PLATE_PRICE_CHANGE_ACTION_LABELS = {
  CREATE: "Đặt giá",
  UPDATE: "Sửa giá",
  DELETE: "Xoá giá",
} as const;

export const PLATE_PRICE_MESSAGES = {
  priceRequired: "Nhập đơn giá",
  pricePositive: "Đơn giá lớn hơn 0",
  typeRequired: "Chọn loại sản phẩm",
  noteLength: "Tối đa 500 ký tự",
} as const;

/** Codes the BE answers on this page (`PlatePriceController`); the rest show the BE's own message. */
export const PLATE_PRICE_ERRORS = {
  OPTIMISTIC_LOCK: "Người khác vừa sửa giá này. Đóng rồi mở lại để xem giá mới.",
} as const;

/** The code's sentence when the BE's message is English (a Vietnamese one is shown as is). */
export const PLATE_PRICE_REFUSALS = {
  PLATE_PRICE_INVALID: "Giá chưa hợp lệ.",
  PLATE_PRICE_NOT_FOUND: "Giá này không còn, đã tải lại.",
  PRINT_METHOD_NOT_FOUND: "Cách in không còn, đã tải lại.",
  PRINT_PRODUCT_TYPE_NOT_FOUND: "Loại sản phẩm không còn, đã tải lại.",
} as const;
