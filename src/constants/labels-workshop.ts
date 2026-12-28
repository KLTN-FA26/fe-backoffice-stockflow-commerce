/**
 * Xưởng in của kho (ADR-0023; BE `WorkshopController` `/workshops`): màn "Xưởng in" và phần chọn xưởng khi lập đơn sản
 * xuất. Một kho in ở xưởng của chính kho đó; xưởng không khai cách in nào thì không in gì.
 */

import { WORKSHOP_LIMITS as LIMITS } from "./production";

import type { WorkshopStatus } from "./production";

export const WORKSHOP_STATUS_LABELS = {
  ACTIVE: "Đang dùng",
  INACTIVE: "Ngừng dùng",
} as const satisfies Record<WorkshopStatus, string>;

export const WORKSHOP_LABELS = {
  pageTitle: "Xưởng in",
  noun: "xưởng",
  searchPlaceholder: "Tìm theo mã hoặc tên xưởng",
  all: "Tất cả",
  statusFilter: "Trạng thái",
  warehouseFilter: "Kho",
  summarySearch: "Tìm kiếm chính",
  optionSearch: "Tìm…",
  optionEmpty: "Không có lựa chọn",
  emptyTitle: "Chưa có xưởng",
  emptyDescription: "Thêm xưởng đầu tiên.",
  errorCopy: {
    pageTitle: "Xưởng in",
    notFoundTitle: "Không tìm thấy xưởng",
    notFoundDescription: "Xưởng không tồn tại.",
    forbiddenDescription: "Tài khoản chưa có quyền xem xưởng.",
    noReadDescription: "Tài khoản chưa có quyền xem xưởng. Liên hệ quản trị để được cấp quyền.",
  },
  column: {
    code: "Mã",
    name: "Tên",
    warehouse: "Kho",
    openOrders: "Đơn đang làm",
    cartons: "Đặt",
    awaiting: "Chờ kho đếm",
    done: "Đã xong",
    remaining: "Còn phải làm",
    methods: "Cách in",
    manager: "Phụ trách",
    leadDays: "Ngày làm chuẩn",
    status: "Trạng thái",
    actions: "Thao tác",
  },
  /** Đơn nhận đủ rời khỏi số liệu nên "Đã xong" có thể giảm: không phải sản lượng tích luỹ. */
  progressNote:
    "Số thùng chỉ tính đơn đã gửi in và chưa kết thúc. Đơn nhận đủ thì không tính nữa, nên Đã xong có thể giảm.",
  progressFailed: "Không tải được số thùng của các xưởng.",
  openOrdersOf: (count: string, workshop: string) =>
    `${count} đơn đang làm, xem đơn của ${workshop}`,
  summarySort: "Sắp xếp",
  sortedByRemaining: { asc: "Còn phải làm (tăng)", desc: "Còn phải làm (giảm)" },
  days: (n: number) => `${n} ngày`,
  noMethods: "Chưa in cách nào",
  methodInactive: (name: string) => `${name} (đã tắt)`,
  rowActions: (code: string) => `Thao tác — ${code}`,
  createAria: "Tạo mới xưởng",
  createTooltip: "Thêm xưởng",
  createDenied: "Bạn không có quyền thêm xưởng",
  edit: "Sửa",
  deactivate: "Ngừng dùng",
  activate: "Dùng lại",
  form: {
    createTitle: "Thêm xưởng",
    // Tên xưởng đã có chữ "Xưởng" ở đầu
    editTitle: (name: string) => `Sửa ${name}`,
    submitCreate: "Thêm",
    submitEdit: "Lưu",
    notSaved: (name: string) => `Chưa lưu ${name}`,
    warehouse: "Kho",
    warehousePlaceholder: "Chọn kho",
    warehouseUnavailable: "Không đọc được danh sách kho.",
    code: "Mã",
    codePlaceholder: "VD: HAN-X1",
    name: "Tên",
    namePlaceholder: "Tên xưởng",
    managerName: "Người phụ trách",
    managerPhone: "Số điện thoại",
    leadDays: "Ngày làm chuẩn",
    daysSuffix: "ngày",
  },
  /** Cách in xưởng làm được: số tối thiểu và ngày làm chỉ để xem, không chặn việc gì; trống = theo cách in. */
  methods: {
    title: "Cách in",
    none: "Chưa in cách nào",
    add: "Thêm cách in",
    addPlaceholder: "Chọn cách in…",
    remove: (name: string) => `Bỏ ${name}`,
    minOrderQuantity: "Tối thiểu (cái)",
    leadTimeDays: "Ngày làm",
    effective: (value: string) => `Đang áp dụng: ${value}`,
    notDeclared: "chưa có",
    inactive: "Đã tắt",
    unavailable: "Không đọc được danh sách cách in.",
  },
  status: {
    deactivateTitle: (name: string) => `Ngừng dùng ${name}?`,
    activateTitle: (name: string) => `Dùng lại ${name}?`,
    deactivateDescription: "Không nhận đơn mới. Việc đang làm vẫn tiếp tục.",
    activateDescription: "Xưởng nhận được đơn mới.",
    usage: "Đang có",
    draftProductionOrders: "Đơn nháp",
    openProductionOrders: "Đơn đang sản xuất",
    plateSets: "Bộ khuôn đang giữ",
    usageFailed: "Không đọc được việc đang có của xưởng.",
  },
  validation: {
    warehouseRequired: "Chọn kho",
    codeRequired: "Nhập mã xưởng",
    codeFormat: `Mã ${LIMITS.codeMin}–${LIMITS.codeMax} ký tự, bắt đầu bằng chữ hoặc số, chỉ gồm chữ, số, '-' hoặc '_'`,
    nameRequired: "Nhập tên xưởng",
    nameMax: `Tên tối đa ${LIMITS.nameMax} ký tự`,
    managerNameMax: `Tối đa ${LIMITS.managerNameMax} ký tự`,
    managerPhoneMax: `Tối đa ${LIMITS.managerPhoneMax} ký tự`,
    leadDaysRange: `Từ ${LIMITS.leadDaysMin} đến ${LIMITS.leadDaysMax} ngày`,
    minRange: "Số nguyên từ 1",
    leadRange: `Số nguyên từ ${LIMITS.leadDaysMin} đến ${LIMITS.leadDaysMax}`,
  },
  toast: {
    created: "Đã thêm xưởng",
    updated: "Đã lưu xưởng",
    deactivated: "Đã ngừng dùng xưởng",
    activated: "Đã dùng lại xưởng",
  },
} as const;

/** Mã lỗi BE của `/workshops` → câu tiếng Việt. */
export const WORKSHOP_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  WORKSHOP_NOT_FOUND: "Không tìm thấy xưởng.",
  WORKSHOP_CODE_TAKEN: "Mã xưởng đã được dùng.",
  WORKSHOP_NAME_TAKEN: "Kho này đã có xưởng trùng tên.",
  WAREHOUSE_NOT_FOUND: "Không tìm thấy kho, hoặc kho đã ngừng dùng.",
  PRINT_METHOD_NOT_FOUND: "Không tìm thấy cách in.",
  PRINT_METHOD_INACTIVE: "Cách in đã tắt — bỏ khỏi danh sách.",
  OPTIMISTIC_LOCK: "Xưởng vừa được người khác sửa, đã tải lại — kiểm tra rồi làm lại.",
};

/**
 * Chọn xưởng khi lập đơn sản xuất (ADR-0023). Một xưởng đang dùng: chỉ hiện tên. Nhiều xưởng: Điều phối chọn xưởng, dòng
 * và số thùng; màn hình chỉ nêu dữ kiện, không gợi ý xưởng nào.
 */
export const WORKSHOP_CHOICE_LABELS = {
  workshop: "Xưởng",
  options: "Chọn xưởng",
  loading: "Đang tải xưởng…",
  loadFailed: "Không tải được danh sách xưởng.",
  retry: "Tải lại",
  noWorkshop: "Kho này chưa có xưởng đang dùng.",
  goToWorkshops: "Mở Xưởng in",
  leadDays: (n: number) => `${n} ngày làm`,
  column: { sku: "SKU", lacking: "Còn thiếu", cartons: "Giao xưởng" },
  printable: "In được",
  notPrintable: "Không in được",
  keepsPlates: "Giữ khuôn",
  noPlates: "Không giữ khuôn",
  lastPrinted: (day: string) => `in ${day}`,
  neverPrinted: "chưa in",
  giveLine: (sku: string) => `Giao ${sku}`,
  giveAll: "Chọn tất cả",
  cartonsOf: (sku: string) => `Số thùng giao xưởng ${sku}`,
  cartonsRange: (max: number) => `Từ 1 đến ${max}`,
  prints: (count: { prints: number; total: number }) =>
    `in được ${count.prints}/${count.total} dòng`,
  pickWorkshop: "Chọn xưởng",
  pickLines: "Chọn dòng",
  pickCartons: "Nhập đúng số thùng",
  cannotPrint: (workshop: string, skus: string) => `${workshop} không in được ${skus}`,
  nothingShort: "Không còn thiếu thùng nào.",
} as const;

/** Lập đơn sản xuất cho phần giao bù của thẻ giao thiếu (BE `POST /production-orders/make-ups`). */
export const MAKE_UP_DRAW_UP_LABELS = {
  open: "Lập đơn sản xuất giao bù",
  title: "Lập đơn sản xuất giao bù",
  order: "Mở đơn bán",
} as const;
