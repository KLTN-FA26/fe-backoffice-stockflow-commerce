/**
 * Phí vận chuyển theo ngân sách xe (QUYET-DINH VC-11 … VC-15) — chữ của các màn back office: giá đặt xe và ngân sách
 * chuyến ở hộp đặt xe, hàng chờ duyệt vượt ngân sách, tham số vận chuyển, công tắc ghép đơn, báo cáo lãi lỗ. File riêng,
 * import thẳng `@/constants/labels-freight`.
 */

import type { FreightBudgetStatus, FreightPriceSource } from "./freight";
import type { FreightCheck, FreightOverrunReviewStatus } from "./statuses";

/** Nhãn trạng thái yêu cầu duyệt (tone ở `lib/status-map`). */
export const FREIGHT_OVERRUN_STATUS_LABELS = {
  REQUESTED: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Bị từ chối",
  WITHDRAWN: "Đã rút",
  UNKNOWN: "Không rõ",
} as const satisfies Record<FreightOverrunReviewStatus | "UNKNOWN", string>;

/** Ngân sách của chuyến (HOP-DONG-API §1.9). */
export const FREIGHT_BUDGET_STATUS_LABELS = {
  FULL: "Đủ ngân sách",
  PARTIAL: "Một phần hàng có ngân sách",
  // §1.9: câu chốt của hợp đồng
  NONE: "Chuyến không có ngân sách (đơn trước khi áp dụng)",
  UNKNOWN: "Không rõ",
} as const satisfies Record<FreightBudgetStatus | "UNKNOWN", string>;

/** Nguồn giá xe (VC-11). */
export const FREIGHT_PRICE_SOURCE_LABELS = {
  CARRIER_ESTIMATE: "Ước tính của hãng lúc đặt",
  DISPATCHER: "Điều phối nhập (đã thoả thuận)",
  // Review fix 2026-12-01: chuyến không được kiểm, hãng API không báo giá loại xe đã xếp — đặt như cũ, không có giá
  UNAVAILABLE: "Không lấy được giá của hãng",
  UNKNOWN: "Không rõ",
} as const satisfies Record<FreightPriceSource | "UNKNOWN", string>;

/** Giá đặt xe có được so với ngân sách chuyến không (§1.9 review fix 2026-12-01, `freightCheck`). */
export const FREIGHT_CHECK_LABELS = {
  CHECKED: "Đã so với ngân sách chuyến",
  SKIPPED_NO_BUDGET: "Không kiểm tra: chuyến không có ngân sách (đơn trước khi áp dụng)",
  SKIPPED_INCOMPLETE_BUDGET:
    "Không kiểm tra: ngân sách chuyến chưa đầy đủ (có đơn trước khi áp dụng)",
} as const satisfies Record<FreightCheck, string>;

/** Hộp đặt xe, ngân sách chuyến, gửi duyệt (VC-11, VC-12). */
export const FREIGHT_BOOKING_LABELS = {
  agreedPrice: "Giá xe đã thoả thuận (chưa VAT)",
  // §8 O-8: giá Điều phối nhập là giá CHƯA VAT
  agreedPriceHint:
    "Giá cả chuyến đã chốt với hãng, chưa gồm VAT — được lưu và so với ngân sách chuyến.",
  plannedPrice: "Giá loại xe đã xếp (chưa VAT)",
  plannedPriceMissing: "Hãng chưa báo giá cho loại xe đã xếp — thử lại sau giây lát.",
  priceExclVat: "Chưa VAT",
  needsApproval: "Cần duyệt",
  panelTitle: "Ngân sách chuyến",
  panelLoading: "Đang tính ngân sách chuyến…",
  panelFailed: "Không tải được ngân sách chuyến. Vẫn đặt xe được — hệ thống kiểm lại khi đặt.",
  budget: "Ngân sách chuyến",
  threshold: "Ngưỡng duyệt",
  approvalLimit: "Cần duyệt từ",
  price: "Giá đang đặt (chưa VAT)",
  overrun: "Chênh so với ngân sách",
  cartonsWithoutBudget: (missing: number, total: number) =>
    `${missing}/${total} thùng chưa có ngân sách — tính 0.`,
  noPriceYet: "Nhập giá để so với ngân sách.",
  withinBudget: "Trong mức cho phép — đặt xe luôn, không cần duyệt.",
  overThreshold: (overrun: string, threshold: string) =>
    `Giá này vượt ngân sách chuyến ${overrun} (ngưỡng ${threshold}): cần Quản lý kinh doanh duyệt trước khi đặt xe.`,
  approvalUsable: (price: string, carrier: string) =>
    `Đã được duyệt đặt tới ${price} với ${carrier} — đặt xe được.`,
  pending: (when: string) => `Đã gửi duyệt lúc ${when} — chờ Quản lý kinh doanh.`,
  lastRejected: (reason: string) => `Lần xin trước bị từ chối: ${reason}`,
  requestAction: "Gửi duyệt vượt ngân sách",
  withdrawAction: "Rút yêu cầu",
  withdrawTitle: "Rút yêu cầu duyệt?",
  withdrawDescription:
    "Yêu cầu kết thúc ở trạng thái Đã rút. Muốn đặt với giá này thì gửi duyệt lại.",
  requestTitle: (loadCode: string) => `Gửi duyệt giá xe vượt ngân sách · ${loadCode}`,
  requestDescription:
    "Quản lý kinh doanh duyệt hoặc từ chối. Được duyệt rồi mới đặt xe với giá này, cùng hãng.",
  requestDescriptionPrice: (price: string) =>
    `Quản lý kinh doanh duyệt hoặc từ chối. Được duyệt rồi mới đặt xe với giá này, cùng hãng. Giá đang đặt (chưa VAT): ${price}.`,
  requestNote: "Lý do xin duyệt",
  requestNoteHint: "Vì sao phải đặt giá này (hết xe giá thấp, đường xa, giờ cao điểm…).",
  requestSubmit: "Gửi duyệt",
  carrier: "Hãng",
  bookedPrice: "Giá đặt xe (chưa VAT)",
  bookedVat: "VAT của hãng",
  bookedSource: "Nguồn giá",
  bookedBudget: "Ngân sách chuyến",
  freightCheck: "Kiểm ngân sách",
  unpriced: "Chưa ghi giá (đặt trước khi áp dụng)",
} as const;

/** Hàng chờ và chi tiết yêu cầu duyệt vượt ngân sách (VC-12). */
export const FREIGHT_OVERRUN_LABELS = {
  pageTitle: "Duyệt giá xe vượt ngân sách",
  noun: "yêu cầu",
  notFoundTitle: "Không tìm thấy yêu cầu",
  notFoundDescription: "Yêu cầu duyệt này không còn hoặc đường dẫn sai.",
  forbiddenDescription: "Bạn không xem được yêu cầu duyệt của kho này.",
  noReadDescription: "Bạn chưa có quyền xem yêu cầu duyệt vượt ngân sách.",
  emptyTitle: "Không có yêu cầu nào",
  emptyDescription:
    "Chuyến xe có giá vượt ngân sách từ ngưỡng trở lên hiện ở đây khi Điều phối gửi duyệt.",
  statusChip: "Trạng thái",
  allStatuses: "Tất cả",
  viewDetail: "Xem chi tiết",
  rowMenu: (loadCode: string) => `Thao tác với yêu cầu của chuyến ${loadCode}`,
  columns: {
    load: "Chuyến",
    warehouse: "Kho",
    carrier: "Hãng · loại xe",
    price: "Giá (chưa VAT)",
    budget: "Ngân sách chuyến",
    overrun: "Vượt",
    requested: "Người gửi",
    status: "Trạng thái",
    orderNumber: "Đơn",
    customer: "Khách hàng",
  },
  detail: {
    title: (loadCode: string) => `Duyệt giá xe · ${loadCode}`,
    code: "Chuyến",
    request: "Yêu cầu",
    budget: "Ngân sách",
    orders: "Đơn trên xe",
    note: "Lời xin duyệt",
    decision: "Kết quả",
    warehouse: "Kho",
    carrier: "Hãng",
    vehicleType: "Loại xe",
    price: "Giá xin đặt (chưa VAT)",
    priceSource: "Nguồn giá",
    serviceCode: "Mã dịch vụ của hãng",
    pickupAt: "Giờ hẹn lấy hàng",
    pickupEarliest: "Sớm nhất",
    requestedBy: "Người gửi",
    requestedAt: "Gửi lúc",
    decidedBy: "Người quyết",
    decidedAt: "Lúc",
    decisionNote: "Ghi chú",
    rejectReason: "Lý do từ chối",
    usable: "Còn dùng được để đặt xe",
    notUsable: "Hàng trên xe đã đổi — cần xin duyệt lại",
    selfRequest: "Bạn là người gửi yêu cầu này — người khác duyệt (bốn mắt).",
    openLoad: "Mở chuyến",
  },
  approve: "Duyệt",
  reject: "Từ chối",
  approveTitle: "Duyệt giá xe vượt ngân sách?",
  approveDescription: (price: string, overrun: string) =>
    `Điều phối được đặt chuyến này với giá tới ${price} (vượt ngân sách ${overrun}), cùng hãng. Không có cấp duyệt cao hơn.`,
  approveNote: "Ghi chú",
  approveNoteHint: "Không bắt buộc — người gửi nhận được ghi chú này.",
  rejectTitle: "Từ chối giá xe vượt ngân sách?",
  rejectDescription:
    "Chuyến vẫn chờ đặt xe. Điều phối đặt hãng khác, giá thấp hơn, hoặc gửi lại kèm lý do mới.",
  rejectReason: "Lý do từ chối",
} as const;

const BUDGET_DESCRIPTION =
  "Áp cho mỗi lần ước tính ngân sách của báo giá và mỗi lần đặt xe từ nay; giá trị đang dùng được chụp lại mỗi lần.";
const READ_ONLY_BUDGET = "Chỉ Quản lý kinh doanh sửa được.";
const SWITCH_DESCRIPTION = "Chỉ áp cho kế hoạch xếp xe lập mới; kế hoạch đã lập giữ cách cũ.";
const READ_ONLY_SWITCH = "Chỉ Quản trị hệ thống bật / tắt được.";

/** Mô tả của panel, kèm câu "chỉ … sửa được" cho người chỉ xem. */
const panelDescription = (description: string, readOnlyNote: string) => (canEdit: boolean) =>
  canEdit ? description : `${description} ${readOnlyNote}`;

/** Tham số vận chuyển (VC-13, VC-14). */
export const FREIGHT_SETTINGS_LABELS = {
  pageTitle: "Tham số vận chuyển",
  notFoundTitle: "Không tìm thấy tham số",
  notFoundDescription: "Tham số vận chuyển chưa được khởi tạo trên máy chủ.",
  forbiddenDescription: "Bạn không xem được tham số vận chuyển.",
  noReadDescription: "Bạn chưa có quyền xem tham số vận chuyển.",
  budgetTitle: "Ngân sách vận chuyển",
  budgetDescription: panelDescription(BUDGET_DESCRIPTION, READ_ONLY_BUDGET),
  loading: "Đang tải tham số",
  contingency: "% dự phòng",
  threshold: "Ngưỡng duyệt vượt ngân sách",
  updated: "Sửa lần cuối",
  never: "Chưa sửa",
  combined: (percent: string) =>
    `Với hai mức này, giá xe thật phải cao hơn ước tính gốc khoảng ${percent} mới cần duyệt.`,
  edit: "Sửa",
  editTitle: "Sửa ngân sách vận chuyển",
  editDescription:
    "Báo giá và chuyến xe đã chụp giá trị cũ giữ nguyên; giá trị mới áp từ lần ước tính / đặt xe sau.",
  percentHint: "Từ 0 đến 100, tối đa 2 chữ số thập phân.",
  note: "Ghi chú",
  noteHint: "Không bắt buộc — lưu vào nhật ký thay đổi.",
  save: "Lưu",
  switchTitle: "Ghép đơn trên xe",
  switchDescription: panelDescription(SWITCH_DESCRIPTION, READ_ONLY_SWITCH),
  switchState: "Hiện tại",
  switchOn: "Đang bật",
  switchOff: "Đang tắt",
  switchOnMeaning: "Một xe được chở hàng của nhiều khách, nhiều địa chỉ.",
  switchOffMeaning: "Mỗi kế hoạch xếp xe chỉ gồm hàng của một khách tới một địa chỉ.",
  turnOn: "Bật ghép đơn",
  turnOff: "Tắt ghép đơn",
  turnOnTitle: "Bật ghép đơn trên xe?",
  turnOffTitle: "Tắt ghép đơn trên xe?",
  turnOnDescription:
    "Kế hoạch lập từ nay được chở hàng của nhiều khách, nhiều địa chỉ trên một xe.",
  turnOffDescription:
    "Kế hoạch lập từ nay chỉ gồm hàng của một khách tới một địa chỉ. Kế hoạch đã lập không đổi.",
  budgetHistory: "Nhật ký đổi ngân sách",
  switchHistory: "Nhật ký công tắc ghép đơn",
  historyNoun: "lần đổi",
  historyEmptyTitle: "Chưa có thay đổi",
  historyEmptyDescription: "Mỗi lần sửa được ghi lại ở đây kèm người sửa và ghi chú.",
  history: {
    changedAt: "Lúc",
    changedBy: "Người đổi",
    contingency: "% dự phòng",
    threshold: "Ngưỡng duyệt",
    allowed: "Ghép đơn",
    note: "Ghi chú",
    change: (before: string, after: string) => `${before} → ${after}`,
  },
} as const;

/** Báo cáo lãi lỗ vận chuyển (VC-15). */
export const FREIGHT_REPORT_LABELS = {
  pageTitle: "Lãi lỗ vận chuyển",
  notFoundTitle: "Không tìm thấy khách hàng",
  notFoundDescription: "Khách đang lọc không còn tồn tại. Bỏ bộ lọc khách rồi xem lại.",
  forbiddenDescription: "Bạn không xem được báo cáo lãi lỗ vận chuyển.",
  noReadDescription: "Bạn chưa có quyền xem báo cáo lãi lỗ vận chuyển.",
  noun: "đơn",
  emptyTitle: "Không có chuyến nào rời kho trong kỳ",
  emptyDescription: "Báo cáo chỉ tính chuyến đã bàn giao cho hãng trong kỳ đã chọn.",
  retry: "Thử lại",
  filters: {
    from: "Từ ngày",
    to: "Đến ngày",
    customerChip: "Khách",
    clear: "Bỏ lọc",
  },
  range: {
    invalid: "Ngày chưa hợp lệ — chọn lại từ ngày và đến ngày.",
    reversed: "Từ ngày đang sau đến ngày — chọn lại khoảng ngày.",
    tooLong:
      "Khoảng ngày dài hơn 366 ngày — báo cáo chỉ xem tối đa 366 ngày một lần. Thu hẹp khoảng ngày.",
  },
  totals: {
    feeAllocated: "Phí thu (phân bổ)",
    cost: "Cước đã đặt",
    margin: "Chênh lệch",
    marginPercent: "% chênh lệch",
    orders: "Đơn",
    loads: "Chuyến",
    unpricedLoads: "Chuyến chưa có giá",
    // Review fix 2026-12-01 (§1.12): của các chuyến chưa có giá, những chuyến đặt sau khi áp dụng mà hãng không báo giá
    priceUnavailableLoads: "Chuyến không lấy được giá",
  },
  unpricedNote: (count: number) =>
    `${count} chuyến chưa có giá (đặt trước khi ghi giá, hoặc hãng không báo giá) — không tính cước, chênh lệch có thể cao hơn thực tế.`,
  columns: {
    order: "Đơn",
    feeAllocated: "Phí phân bổ cho kỳ",
    cost: "Cước",
    margin: "Chênh lệch",
    basis: "Cách chia",
  },
  loadsAndCartons: (loads: string, cartons: string) => `${loads} chuyến · ${cartons} thùng`,
  orderFee: (fee: string) => `Phí của đơn: ${fee}`,
  weightBasis: {
    BUDGET: "Phí chia theo ngân sách thùng",
    CARTONS: "Phí chia theo số thùng",
    UNKNOWN: "—",
  },
  shareBasis: {
    VOLUME: "Cước chia theo thể tích",
    MIXED: "Có chuyến chia theo số thùng (thiếu kích thước)",
    UNKNOWN: "—",
  },
  unpricedRow: (count: number) => `${count} chuyến chưa có giá`,
  priceUnavailableRow: (count: number) => `${count} chuyến không lấy được giá`,
} as const;

/** Câu kiểm tra ô nhập (Input schema — khớp ràng buộc BE của HOP-DONG-API §3). */
export const FREIGHT_FIELD_MESSAGES = {
  percentRequired: "Nhập một số từ 0 đến 100",
  percentRange: "Từ 0 đến 100",
  percentDecimals: "Tối đa 2 chữ số thập phân",
  noteTooLong: "Tối đa 500 ký tự",
  noteRequired: "Nhập lý do",
  rejectReasonRequired: "Nhập lý do từ chối",
  agreedPriceRequired: "Nhập giá xe đã thoả thuận",
  agreedPriceTooLarge: "Giá quá lớn",
  rangeInvalid: "Ngày không có thật",
  rangeReversed: "Từ ngày phải trước đến ngày",
  rangeTooLong: "Tối đa 366 ngày",
} as const;

/** `errorCode` BE (HOP-DONG-API §3.1) → câu tiếng Việt (bản `vi` của BE). */
export const FREIGHT_ERROR_MESSAGES = {
  FREIGHT_PRICE_UNAVAILABLE: "Hãng chưa báo giá cho loại xe đã xếp; thử lại sau giây lát.",
  FREIGHT_OVERRUN_APPROVAL_REQUIRED:
    "Giá xe vượt ngân sách chuyến từ ngưỡng trở lên: cần Quản lý kinh doanh duyệt.",
  // Review fix 2026-12-01: cả khi giá dưới ngưỡng lẫn khi một lần duyệt còn dùng được đã phủ giá này (§1.10)
  FREIGHT_OVERRUN_NOT_NEEDED:
    "Không cần xin duyệt: giá dưới ngưỡng hoặc đã có duyệt cho mức giá này",
  FREIGHT_OVERRUN_REVIEW_PENDING: "Chuyến này đã có yêu cầu đang chờ duyệt.",
  FREIGHT_OVERRUN_REVIEW_NOT_PENDING: "Yêu cầu không còn chờ duyệt.",
  FREIGHT_OVERRUN_REVIEW_SELF: "Người duyệt phải khác người gửi yêu cầu.",
  FREIGHT_OVERRUN_REVIEW_NOT_FOUND: "Không tìm thấy yêu cầu duyệt vượt ngân sách.",
  LOAD_PLAN_CONSOLIDATION_OFF:
    "Đang tắt ghép đơn: một kế hoạch chỉ gồm hàng của một khách tới một địa chỉ.",
} as const;

/** Toast thành công. */
export const FREIGHT_TOAST_MESSAGES = {
  requested: "Đã gửi Quản lý kinh doanh duyệt giá xe.",
  withdrawn: "Đã rút yêu cầu duyệt.",
  approved: "Đã duyệt giá xe — Điều phối được đặt xe.",
  rejected: "Đã từ chối giá xe.",
  budgetSaved: "Đã lưu ngân sách vận chuyển.",
  switchSaved: "Đã đổi công tắc ghép đơn trên xe.",
} as const;

/** Kế hoạch xếp xe khi tắt ghép đơn (VC-13, HOP-DONG-API §1.11). */
export const FREIGHT_CONSOLIDATION_LABELS = {
  offNotice:
    "Đang tắt ghép đơn: kế hoạch chỉ gồm hàng của một khách tới một địa chỉ. Chọn một lô thì lô khác khách / địa chỉ bị khoá.",
  otherDelivery: "Khác khách hoặc địa chỉ với lô đã chọn",
  address: "Địa chỉ giao",
} as const;
