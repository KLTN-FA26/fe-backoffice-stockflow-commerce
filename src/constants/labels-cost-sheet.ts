/**
 * Giá vốn & khung giá, Chờ giá vốn (ADR-0021; BE `CostSheetController`, `CostRequestController`, `MarginPolicyController`
 * margin-override, `SkuComparisonController`). File riêng, import thẳng `@/constants/labels-cost-sheet`. Nhãn 1–3 chữ.
 */

/** Giới hạn BE: 1–10 mức (`CostSheet.MAX_BREAKS`), số thùng 1–1.000.000 (`CostBreak.MAX_CARTONS`), chữ ≤ 500. */
export const COST_SHEET_LIMITS = {
  breaksMax: 10,
  minCartonsMax: 1_000_000,
  /** Giá vốn VND nguyên; số JSON chỉ giữ chính xác 15 chữ số. */
  unitCostDigitsMax: 15,
  textMax: 500,
  markupMax: 1000,
  askCountsMax: 20,
  expiringDefaultDays: 30,
} as const;

export const COST_SHEET_LABELS = {
  pageTitle: "Giá vốn & khung giá",
  tabs: { sheets: "Đang dùng", expiring: "Sắp hết hạn" },
  createTooltip: "Nhập giá vốn cho một SKU",
  createDenied: "Chỉ Kế toán nhập giá vốn",
  emptyTitle: "Chưa có giá vốn",
  emptyDescription: "Nhập từ hàng chờ",
  notFoundTitle: "Không tìm thấy giá vốn",
  notFoundDescription: "Giá vốn không tồn tại hoặc đường dẫn không hợp lệ.",
  forbiddenDescription: "Bạn không có quyền xem giá vốn.",
  noReadDescription: "Tài khoản của bạn chưa được cấp quyền xem giá vốn.",
  col: {
    sku: "SKU",
    customer: "Khách hàng",
    productType: "Loại sản phẩm",
    breaks: "Mức số thùng",
    validUntil: "Hiệu lực đến",
    state: "Trạng thái",
    layer: "Khung",
    enteredAt: "Nhập lúc",
    daysLeft: "Còn lại",
    inUse: "Đang dùng",
    actions: "Thao tác",
  },
  filter: {
    sku: "Tìm SKU…",
    customerNoPicker: "Chọn ở dòng: Lọc theo khách",
    typeSearch: "Tìm loại…",
    typeEmpty: "Không có loại",
    state: "trạng thái",
    layer: "khung",
    ownBand: "Chỉ khung riêng",
    expiring: "Hết hạn trong (ngày)",
    filterByCustomer: "Lọc theo khách này",
  },
  summary: {
    /** The chip of a filter whose name is not on screen (a customer or type off this page). */
    filtered: "Đang lọc",
    yes: "Có",
    customer: "Khách hàng",
    type: "Loại",
    state: "Trạng thái",
    layer: "Khung",
    own: "Khung riêng",
    expiring: "Hết hạn trong",
    sku: "SKU",
  },
  breakLine: (cartons: string) => `Từ ${cartons} thùng`,
  days: (n: string) => `${n} ngày`,
  inUse: "Đang dùng",
  ownBand: "Khung riêng",
  expiringEmpty: "Không có giá vốn sắp hết hạn",
  expiringWithin: "Trong",
} as const;

export const COST_SHEET_FORM_LABELS = {
  createTitle: "Nhập giá vốn",
  replaceTitle: "Nhập bảng mới",
  sku: "SKU",
  skuHint: "SKU riêng của khách",
  validFrom: "Từ ngày",
  validUntil: "Đến ngày",
  validityHint: "Bỏ trống: theo chính sách",
  breaks: "Mức số thùng",
  minCartons: "Từ số thùng",
  unitCost: "Giá vốn / cái (VND)",
  addBreak: "Thêm mức",
  removeBreak: (n: number) => `Xoá mức ${n}`,
  breakLabel: (n: number) => `Mức ${n}`,
  breakLimit: "Tối đa 10 mức.",
  note: "Ghi chú",
  copyFrom: "Chép từ mã khác",
  copiedFrom: (sku: string) => `Đã chép từ ${sku}`,
  copyEmpty: "Không có mã để chép",
  copyRevised: "Mã được sửa",
  copySameCustomer: "Cùng khách",
  save: "Lưu giá vốn",
  saved: "Đã lưu giá vốn.",
  current: "Bảng hiện tại",
  revisionSheet: "Bảng mã cũ",
  useThese: "Dùng các mức này",
  err: {
    sku: "SKU chưa đúng (chữ, số, . _ -)",
    breaksCount: "Cần 1 đến 10 mức",
    minCartons: "Số thùng là số nguyên 1–1.000.000",
    duplicate: "Hai mức trùng số thùng",
    unitCost: "Giá vốn là số VND nguyên > 0, tối đa 15 chữ số",
    digitsOnly: "Chỉ gõ chữ số (vd 1250)",
    fromAfterToday: "Từ ngày không sau hôm nay",
    untilBeforeToday: "Đến ngày không trước hôm nay",
    untilBeforeFrom: "Đến ngày không trước từ ngày",
    note: "Tối đa 500 ký tự",
  },
} as const;

export const COST_SHEET_DETAIL_LABELS = {
  breaksTitle: "Mức số thùng",
  col: {
    minCartons: "Từ số thùng",
    unitCost: "Giá vốn",
    floor: "Giá sàn",
    suggested: "Giá đề xuất",
    layer: "Khung",
  },
  markup: (plus: string, margin: string) => `Cộng ${plus}% · Biên ${margin}%`,
  facts: {
    customer: "Khách hàng",
    productType: "Loại sản phẩm",
    validity: "Hiệu lực",
    origin: "Nguồn",
    source: "Chép từ",
    enteredBy: "Người nhập",
    note: "Ghi chú",
  },
  historyTitle: "Lịch sử",
  historyMore: "Xem lịch sử",
  historyEmpty: "Chưa có lịch sử",
  historyCol: { at: "Lúc", what: "Việc", by: "Người", detail: "Chi tiết" },
  historyAction: {
    ENTERED: "Nhập giá vốn",
    EXTENDED: "Gia hạn",
    COPIED_FROM_PARENT: "Chép từ mã cũ",
    SUPERSEDED: "Bị thay",
    SET: "Đặt khung riêng",
    REMOVED: "Bỏ khung riêng",
  } as Readonly<Record<string, string>>,
  allBreaks: "Mọi mức",
  supersededNotice: "Bảng này đã được thay.",
  openActive: "Mở bảng đang dùng",
  overrideTitle: "Khung riêng",
  overrideBy: (name: string) => `Đặt bởi ${name}`,
  system: "Hệ thống",
  actions: {
    extend: "Gia hạn",
    override: "Đặt khung riêng",
    editOverride: "Sửa khung riêng",
    removeOverride: "Bỏ khung riêng",
    replace: "Nhập bảng mới",
  },
  extendTitle: "Gia hạn giá vốn",
  extendDescription: "Giữ nguyên giá vốn, hiệu lực từ hôm nay theo chính sách.",
  extended: "Đã gia hạn giá vốn.",
} as const;

export const MARGIN_OVERRIDE_LABELS = {
  title: "Đặt khung riêng",
  editTitle: "Sửa khung riêng",
  description: "Cộng trên giá vốn, áp cho SKU này.",
  min: "Cộng tối thiểu (%)",
  target: "Cộng đề xuất (%)",
  perBreak: "Theo từng mức",
  reason: "Lý do",
  keepPrevious: "Giữ như bảng trước",
  keepPreviousHint: (min: string, target: string) => `Bảng trước: ${min}% – ${target}%`,
  save: "Lưu khung",
  saved: "Đã lưu khung riêng.",
  removeTitle: "Bỏ khung riêng",
  removeDescription: "Các mức sẽ theo khung của loại sản phẩm hoặc mặc định.",
  removeConfirm: "Bỏ khung",
  removed: "Đã bỏ khung riêng.",
  err: {
    percent: "Từ 0 đến 1000, tối đa 2 số lẻ",
    minAboveTarget: "Tối thiểu không lớn hơn đề xuất",
    reason: "Cần lý do (tối đa 500 ký tự)",
  },
} as const;

export const COMPARISON_LABELS = {
  title: "So với mã cũ",
  revisionOf: (sku: string) => `Bản sửa của ${sku}`,
  current: "Mã này",
  parent: "Mã cũ",
  noDifference: "In giống mã cũ",
  differences: "Khác",
  lastSheet: "Giá vốn mã cũ",
  noLastSheet: "Mã cũ chưa có giá vốn",
  plateSets: "Bộ khuôn mã cũ",
  expired: "Hết hạn",
  plateCol: {
    status: "Trạng thái",
    plates: "Số khuôn",
    holder: "Nơi giữ",
    lastUsed: "Dùng gần nhất",
    keepUntil: "Giữ đến",
    cost: "Giá khuôn",
  },
  loadFailed: "Không tải được so sánh",
} as const;

/** Stale answers: the screen reloaded, and says so whatever the BE wrote. */
export const COST_STALE_MESSAGES: Readonly<Record<string, string>> = {
  OPTIMISTIC_LOCK: "Dữ liệu vừa được người khác đổi, đã tải lại — kiểm tra rồi làm lại.",
  COST_REQUEST_NOT_OPEN: "Yêu cầu này không còn mở, đã tải lại.",
  COST_SHEET_NOT_FOUND: "Bảng không còn như trên màn, đã tải lại.",
};

/**
 * Refusals of the cost flow in Vietnamese. The BE throws these with an English sentence of its own and no bundle key
 * (`CostSheet`, `CostSheetService`, `CostRequestService`, `MarginPolicyService.putOverride` / `removeOverride`), so its
 * `message` is English and the screen says these instead.
 */
export const COST_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  COST_SHEET_SUPERSEDED: "Bảng giá vốn này đã được thay.",
  CUSTOMER_SKU_NOT_FOUND: "Không tìm thấy SKU của khách.",
  COST_SHEET_SKU_INACTIVE: "SKU đã ngừng dùng.",
  COST_SHEET_EXTENSION_NOT_LATER: "Gia hạn không kéo dài hiệu lực.",
  MARGIN_OVERRIDE_REASON_REQUIRED: "Nhập lý do.",
  MARGIN_POLICY_INVALID: "Khung giá chưa hợp lệ.",
  INVALID_QUOTE_TRANSITION: "Báo giá không còn ở bản nháp.",
  NOT_FOUND: "Không còn tìm thấy, đã tải lại.",
};
