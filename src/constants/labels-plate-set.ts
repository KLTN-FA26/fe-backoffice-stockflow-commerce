/**
 * Bộ khuôn (BE `PlateSetController` `/plate-sets`, `/plate-settings`; khuôn trên dòng Đơn sản xuất) — chữ trên màn.
 * File riêng, import thẳng `@/constants/labels-plate-set`. Nhãn enum của BE ở `labels-quote-costing.ts`, phần màn hình
 * thêm (trạng thái Hết hạn, khoá lưu) ở `plate-set.ts`.
 */

/** Giới hạn của BE: chữ ≤ 500 (`@Size`), báo trước 1–365 ngày (`PlateSetService.updateSetting`). */
export const PLATE_SET_LIMITS = {
  textMax: 500,
  noticeDaysMin: 1,
  noticeDaysMax: 365,
} as const;

/** Lọc "sắp hết hạn trong N ngày" (BE `expiringWithinDays` ≥ 0). */
export const PLATE_SET_EXPIRING_PRESETS = [7, 30, 90] as const;

export const PLATE_SET_LABELS = {
  pageTitle: "Bộ khuôn",
  noun: "bộ khuôn",
  notFoundTitle: "Không tìm thấy bộ khuôn",
  notFoundDescription: "Bộ khuôn không còn hoặc đường dẫn sai.",
  forbiddenDescription: "Bạn không có quyền xem bộ khuôn.",
  noReadDescription: "Bạn không có quyền xem bộ khuôn.",
  emptyTitle: "Chưa có bộ khuôn",
  emptyDescription: "Có khi duyệt thiết kế",
  rowActions: (sku: string) => `Thao tác — khuôn ${sku}`,
  viewDetail: "Xem chi tiết",
  all: "Tất cả",
  optionSearch: "Tìm…",
  optionEmpty: "Không có lựa chọn",
  column: {
    skus: "Mã hàng",
    method: "Cách in",
    holder: "Nơi giữ",
    status: "Trạng thái",
    fee: "Tiền khuôn",
    keepUntil: "Giữ đến",
    units: "Đã in",
    cost: "Chi phí",
    actions: "Thao tác",
  },
  filter: {
    sku: "mã hàng",
    skuPlaceholder: "Gõ mã hàng…",
    holder: "nơi giữ",
    customer: "khách hàng",
    status: "trạng thái",
    expiring: "sắp hết hạn",
    expiringDays: "Trong số ngày",
    expiringChip: (days: number) => `Trong ${days} ngày`,
    summarySku: "Mã hàng",
    summaryHolder: "Nơi giữ",
    summaryCustomer: "Khách hàng",
    summaryStatus: "Trạng thái",
    summaryExpiring: "Sắp hết hạn",
    filtering: "Đang lọc",
  },
  settings: {
    open: "Cài báo trước",
    title: "Báo trước hết hạn khuôn",
    days: "Số ngày báo trước",
    submit: "Lưu",
    readOnly: "Chỉ xem",
    daysRange: "Từ 1 đến 365 ngày",
    current: (days: number) => `${days} ngày`,
  },
  detail: {
    facts: "Thông tin",
    method: "Cách in",
    plateCount: "Số bản",
    cost: "Chi phí làm",
    noCost: "Chưa nhập",
    cause: "Lý do làm",
    holder: "Nơi giữ",
    noHolder: "Chưa có",
    madeOn: "Ngày làm",
    lastUsedOn: "Lần in cuối",
    unitsPrinted: "Đã in",
    keepUntil: "Giữ đến",
    extendedUntil: "Gia hạn đến",
    extendedUnits: "In thêm",
    fee: "Tiền khuôn",
    enteredBy: "Người nhập",
    retired: "Ngưng dùng",
    retiredReason: "Lý do",
    borneFor: "Công ty chịu cho",
    borneQuote: "Báo giá",
    borneOrder: "Đơn hàng",
    links: "Bộ liên quan",
    base: "Bộ gốc",
    baseMissing: "Bộ gốc hỏng / hết hạn",
    basedOn: "Làm lại từ",
    partials: "Bộ làm một phần",
    open: "Mở",
    note: "Ghi chú",
    history: "Lịch sử",
    historyEmpty: "Chưa có lịch sử.",
    uses: "Lệnh sản xuất đã in",
    usesEmpty: "Chưa có lệnh sản xuất nào.",
    actionsMenu: "Thao tác khác với bộ khuôn",
    units: (n: string) => `${n} cái`,
  },
  historyColumn: {
    at: "Lúc",
    action: "Việc",
    change: "Thay đổi",
    note: "Ghi chú",
    by: "Người làm",
  },
  usesColumn: {
    code: "Lệnh sản xuất",
    sku: "Mã hàng",
    status: "Trạng thái",
    started: "Bắt đầu in",
    units: "Đã in",
  },
  action: {
    extend: "Gia hạn",
    remake: "Làm lại",
    fullSet: "Làm đủ bộ",
    transfer: "Chuyển nơi giữ",
    cost: "Sửa chi phí",
    retire: "Ngưng dùng",
  },
  dialog: {
    note: "Ghi chú",
    reason: "Lý do",
    cost: "Chi phí (₫)",
    save: "Lưu",
    extendTitle: "Gia hạn bộ khuôn",
    extendUntil: "Giữ đến ngày",
    extendUnits: "In thêm (cái)",
    extendNeedOne: "Nhập ngày hoặc số cái",
    remakeTitle: "Làm lại bộ khuôn",
    remakeCause: "Lý do làm lại",
    companyBorne: "Công ty chịu",
    borneKind: "Chịu cho",
    borneOrder: "Đơn hàng",
    borneQuote: "Báo giá",
    borneOrderPick: "Tìm đơn hàng…",
    borneQuotePick: "Tìm báo giá…",
    borneRequired: "Chọn đơn hàng hoặc báo giá",
    borneNoteRequired: "Nhập lý do công ty chịu",
    fullSetTitle: "Làm đủ bộ khuôn",
    fullSetPayer: "Ai trả",
    retireTitle: "Ngưng dùng bộ khuôn",
    retireKind: "Vì sao",
    transferTitle: "Chuyển nơi giữ khuôn",
    transferTo: "Nhà in nhận",
    transferPick: "Chọn nhà in",
    costTitle: "Sửa chi phí khuôn",
    partialsFollow: (n: number) => `${n} bộ làm một phần sẽ theo bộ mới`,
  },
  validation: {
    costRequired: "Nhập chi phí",
    costPositive: "Chi phí lớn hơn 0",
    costMax: "Chi phí quá lớn",
    costUnchanged: "Chi phí không đổi",
    textRequired: "Bắt buộc",
    textMax: "Tối đa 500 ký tự",
    unitsMin: "Ít nhất 1 cái",
    untilFuture: "Chọn ngày sau hôm nay",
    pickProducer: "Chọn nhà in",
    pickCause: "Chọn lý do",
  },
  toast: {
    extended: "Đã gia hạn bộ khuôn",
    remade: "Đã tạo bộ khuôn làm lại",
    fullSet: "Đã tạo bộ khuôn đủ bộ",
    retired: "Đã ngưng dùng bộ khuôn",
    transferred: "Đã chuyển nơi giữ khuôn",
    costCorrected: "Đã sửa chi phí khuôn",
    settingSaved: "Đã lưu số ngày báo trước",
  },
} as const;

/** Khuôn trên dòng Đơn sản xuất (BE `ProductionOrderLine.plate`, `plateHolderDiffers`; `LineEditRequest.plateAction`). */
export const PRODUCTION_PLATE_LABELS = {
  column: "Khuôn",
  none: "Chưa có khuôn",
  holderDiffers: "Khác nơi giữ",
  expired: "Hết hạn",
  keepUntil: (day: string) => `giữ đến ${day}`,
  choice: "Khuôn ở nhà in khác",
  newCost: "Chi phí khuôn mới (₫)",
  /** Visible caption of the new plates' cost box (the full wording stays its accessible name). */
  costCaption: "Chi phí khuôn",
  companyBorne: "Công ty chịu",
  costRequired: "Nhập chi phí khuôn mới",
  costPositive: "Chi phí lớn hơn 0",
  drawnPlates: (n: number) => `${n} dòng cần chọn khuôn`,
} as const;

/** Ai trả khi làm đủ bộ, theo lý do (`PlateSetService.fullSet`: WORN → khách, WORKSHOP → công ty). */
export const PLATE_PAYER_LABELS = {
  REMAKE_WORN: "Khách trả",
  REMAKE_WORKSHOP: "Công ty chịu",
} as const;

/** Mã lỗi BE của bộ khuôn → câu tiếng Việt (BE trả câu tiếng Anh cho PLATE_SET_STATE_INVALID). */
export const PLATE_SET_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  PLATE_SET_NOT_FOUND: "Không tìm thấy bộ khuôn.",
  PLATE_SET_STATE_INVALID: "Trạng thái bộ khuôn không cho phép việc này. Dữ liệu đã được tải lại.",
  PLATE_SET_INVALID: "Thông tin bộ khuôn chưa hợp lệ.",
  PRODUCER_NOT_FOUND: "Không tìm thấy nhà in.",
  PRODUCER_INACTIVE: "Nhà in đã ngừng dùng — chọn nhà in khác.",
  OPTIMISTIC_LOCK: "Bộ khuôn vừa được người khác thay đổi, đã tải lại — kiểm tra rồi làm lại.",
};

/** `PLATE_SET_STATE_INVALID` → `details.reason` (`PlateSetService`, `PlateSet.requireExpiryBorne`). */
export const PLATE_SET_REFUSAL_MESSAGES: Readonly<Record<string, string>> = {
  NO_QUOTE_BEFORE_EXPIRY:
    "Báo giá / đơn đã chọn không gửi trước ngày hết hạn khuôn, hoặc không còn đợt in — khách trả tiền làm lại.",
  NOT_PARTIAL: "Bộ này không phải bộ làm một phần chờ thay.",
  BASE_LIVE: "Bộ gốc vẫn dùng được — không cần làm đủ bộ.",
  BASE_REMADE: "Bộ đã được làm lại rồi.",
  CAUSE_NOT_FOR_BASE: "Người trả không hợp với lý do bộ gốc ngưng dùng.",
  NO_SKU_SOLD: "Không còn mã hàng nào đang bán in bằng bộ này.",
  /** Không phải `reason`: làm lại bị từ chối kèm `details.cause` (`PlateSetService.remake`). */
  REMAKE_NOT_READY:
    "Bộ này đã được làm lại rồi, hoặc không còn ở trạng thái làm lại với lý do này.",
  NONE: "Mã hàng chưa có bộ khuôn để in.",
  /** Không phải `reason`: chuyển nơi giữ gặp `details.clashPlateSetId`. */
  CLASH: "Nhà in này đã giữ một bộ khuôn của mã hàng này.",
};

/** `PLATE_SET_INVALID` → `fieldErrors[].code` theo trường (`PlateSet`, `PlateSetService.invalid`). */
export const PLATE_SET_FIELD_MESSAGES: Readonly<Record<string, string>> = {
  "cost.NotNull": "Nhập chi phí",
  "cost.Positive": "Chi phí lớn hơn 0",
  "cost.Whole": "Chi phí là số đồng nguyên",
  "cost.Max": "Chi phí quá lớn",
  "cost.Changed": "Chi phí không đổi",
  "until.NotNull": "Nhập ngày hoặc số cái",
  "until.Future": "Chọn ngày sau hôm nay",
  "units.Min": "Ít nhất 1 cái",
  "note.NotBlank": "Nhập lý do",
  "reason.NotBlank": "Nhập lý do",
  "borneForQuoteId.OneOf": "Chọn đơn hàng hoặc báo giá",
  "borneForQuoteId.Null": "Chỉ khi công ty chịu",
  "expiryNoticeDays.Range": "Từ 1 đến 365 ngày",
  "plateCount.Range": "Số khuôn không hợp lệ",
  "reason.Size": "Tối đa 500 ký tự",
  "cause.OneOf": "Chọn lý do",
  "kind.OneOf": "Chọn lý do",
  /** A field code with no sentence above: the BE's own is English (`PlateSet.invalid`). */
  fallback: "Giá trị chưa hợp lệ",
};
