/**
 * Giá đặt xe và tham số vận chuyển (QUYET-DINH VC-11, VC-13; BE #569 bỏ ngân sách chuyến, duyệt vượt ngân sách, ngưỡng và
 * báo cáo lãi lỗ) — chữ của các màn back office: giá đã thoả thuận ở hộp đặt xe và thẻ chuyến, công tắc ghép đơn. File
 * riêng, import thẳng `@/constants/labels-freight`.
 */

/** Hộp đặt xe và thẻ đặt xe (VC-11): giá đã thoả thuận do kho nhập. */
export const FREIGHT_BOOKING_LABELS = {
  agreedPrice: "Giá xe đã thoả thuận (chưa VAT)",
  // §8 O-8: giá kho nhập là giá CHƯA VAT
  agreedPriceHint: "Giá cả chuyến đã chốt với hãng, chưa gồm VAT — bắt buộc, được lưu theo chuyến.",
  bookedPrice: "Giá đặt xe (chưa VAT)",
  unpriced: "Chưa ghi giá (đặt trước khi ghi giá)",
} as const;

const BUDGET_DESCRIPTION =
  "Áp cho mỗi lần ước tính ngân sách vận chuyển của báo giá từ nay; giá trị đang dùng được chụp lại mỗi lần.";
const READ_ONLY_BUDGET = "Chỉ Quản lý kinh doanh sửa được.";
const SWITCH_DESCRIPTION = "Chỉ áp cho kế hoạch xếp xe lập mới; kế hoạch đã lập giữ cách cũ.";
const READ_ONLY_SWITCH = "Chỉ Quản trị hệ thống bật / tắt được.";

/** Mô tả của panel, kèm câu "chỉ … sửa được" cho người chỉ xem. */
const panelDescription = (description: string, readOnlyNote: string) => (canEdit: boolean) =>
  canEdit ? description : `${description} ${readOnlyNote}`;

/** Tham số vận chuyển (VC-13): công tắc ghép đơn trên xe. */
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
  updated: "Sửa lần cuối",
  never: "Chưa sửa",
  edit: "Sửa",
  editTitle: "Sửa % dự phòng",
  editDescription: "Báo giá đã chụp giá trị cũ giữ nguyên; giá trị mới áp từ lần ước tính sau.",
  percentHint: "Từ 0 đến 100, tối đa 2 chữ số thập phân.",
  save: "Lưu",
  note: "Ghi chú",
  noteHint: "Không bắt buộc — lưu vào nhật ký thay đổi.",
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
  budgetHistory: "Nhật ký đổi % dự phòng",
  switchHistory: "Nhật ký công tắc ghép đơn",
  historyNoun: "lần đổi",
  historyEmptyTitle: "Chưa có thay đổi",
  historyEmptyDescription: "Mỗi lần sửa được ghi lại ở đây kèm người sửa và ghi chú.",
  history: {
    changedAt: "Lúc",
    changedBy: "Người đổi",
    contingency: "% dự phòng",
    allowed: "Ghép đơn",
    note: "Ghi chú",
    change: (before: string, after: string) => `${before} → ${after}`,
  },
} as const;

/** Câu kiểm tra ô nhập (Input schema — khớp ràng buộc BE của HOP-DONG-API §3). */
export const FREIGHT_FIELD_MESSAGES = {
  percentRequired: "Nhập một số từ 0 đến 100",
  percentRange: "Từ 0 đến 100",
  percentDecimals: "Tối đa 2 chữ số thập phân",
  noteTooLong: "Tối đa 500 ký tự",
  agreedPriceRequired: "Nhập giá xe đã thoả thuận",
  agreedPriceTooLarge: "Giá quá lớn",
} as const;

/** `errorCode` BE (HOP-DONG-API §3.1) → câu tiếng Việt (bản `vi` của BE). */
export const FREIGHT_ERROR_MESSAGES = {
  LOAD_PLAN_CONSOLIDATION_OFF:
    "Đang tắt ghép đơn: một kế hoạch chỉ gồm hàng của một khách tới một địa chỉ.",
} as const;

/** Toast thành công. */
export const FREIGHT_TOAST_MESSAGES = {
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
