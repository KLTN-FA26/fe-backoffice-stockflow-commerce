/**
 * Chờ giá vốn (BE `CostRequestController`, `GET /cost-requests/by-quote-request/{id}`; BR-Q20, BR-Q21). File riêng,
 * import thẳng `@/constants/labels-cost-request`. Không có chữ "giá vốn" kèm số tiền: Sale cũng đọc màn này.
 */

export const COST_REQUEST_LABELS = {
  pageTitle: "Chờ giá vốn",
  emptyTitle: "Không có SKU chờ giá vốn",
  emptyDescription: "Từ yêu cầu báo giá",
  notFoundTitle: "Không tìm thấy yêu cầu",
  notFoundDescription: "Yêu cầu không tồn tại hoặc đường dẫn không hợp lệ.",
  forbiddenDescription: "Bạn không có quyền xem hàng chờ giá vốn.",
  noReadDescription: "Tài khoản của bạn chưa được cấp quyền xem hàng chờ giá vốn.",
  noun: "yêu cầu",
  col: {
    sku: "SKU",
    customer: "Khách hàng",
    cartons: "Số thùng",
    sources: "Nguồn",
    dueAt: "Hạn",
    status: "Trạng thái",
    actions: "Thao tác",
  },
  overdue: "Quá hạn",
  missing: (counts: string) => `Thiếu ${counts}`,
  revisionOf: (sku: string) => `Bản sửa của ${sku}`,
  cartonsUnit: "thùng",
  filter: {
    status: "trạng thái",
    statusSearch: "Tìm trạng thái…",
    statusEmpty: "Không có",
    overdue: "hạn",
    overdueOnly: "Quá hạn",
    notOverdue: "Còn hạn",
    customer: "khách hàng",
    customerNoPicker: "Chọn ở dòng: Lọc theo khách",
  },
  summary: { status: "Trạng thái", overdue: "Hạn", customer: "Khách hàng", filtered: "Đang lọc" },
  actions: {
    enter: "Nhập giá vốn",
    enterAll: "Nhập cả yêu cầu",
    compare: "So với mã cũ",
    cancel: "Huỷ yêu cầu",
    filterByCustomer: "Lọc theo khách này",
    openSheet: "Xem giá vốn",
  },
  cancelTitle: "Huỷ yêu cầu giá vốn",
  cancelDescription: (sku: string) => `Kế toán sẽ không nhập giá cho ${sku} nữa.`,
  cancelled: "Đã huỷ yêu cầu.",
  cancelReason: "Lý do huỷ",
  sourceBy: (name: string) => `bởi ${name}`,
  /** A source line: the cartons it asks. */
  sourceCartons: (cartons: string) => `${cartons} thùng`,
  /** Sources that read alike, collapsed. */
  sourceTimes: (count: number) => `×${count}`,
  withdrawn: "Đã rút",
} as const;

export const ASK_COST_LABELS = {
  button: "Xin giá vốn",
  title: "Xin giá vốn",
  description: (sku: string) => `Kế toán nhập giá cho ${sku}.`,
  cartons: "Số thùng cần giá",
  cartonsHint: "Cách nhau bằng dấu phẩy",
  submit: "Gửi",
  asked: "Đã gửi Kế toán.",
  err: {
    cartons: "Nhập 1–20 số thùng nguyên > 0",
  },
} as const;

export const QUOTE_REQUEST_COSTING_LABELS = {
  pageTitle: "Nhập giá vốn theo yêu cầu",
  empty: "Yêu cầu này không có SKU chờ giá vốn",
  asked: (counts: string) => `Cần giá: ${counts}`,
  done: "Đã có giá",
  back: "Về hàng chờ",
} as const;
