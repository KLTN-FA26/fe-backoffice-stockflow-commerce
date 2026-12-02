/**
 * Chữ của hai trang danh sách trợ lý: "Cần thu" (FE-2) và "Cần đôn đốc" (FE-3). File riêng để không sửa chung
 * `labels-assistant.ts` / `labels-nav.ts` với các phần khác. Nhãn enum (ưu tiên, lý do đôn đốc, giọng) ở `labels-assistant.ts`.
 */

/** Nhãn mục menu (cũng là breadcrumb — tên trang). */
export const ASSISTANT_NAV_LABELS = {
  collections: "Cần thu",
  followUps: "Cần đôn đốc",
} as const;

/** Chữ dùng chung của hai trang. */
export const ASSISTANT_LIST_LABELS = {
  summarySearch: "Tìm kiếm chính",
  summaryColumnSearch: "Tìm trong cột",
  summaryColumns: "Cột hiển thị",
  optionSearch: "Gõ để tìm…",
  optionEmpty: "Không có lựa chọn khớp",
  columnSearch: (column: string) => `Lọc theo ${column.toLocaleLowerCase("vi")}…`,
  filteredTitle: "Không tìm thấy kết quả",
  filteredDescription: "Không có dòng nào khớp bộ lọc hiện tại.",
  clearFilters: "Bỏ bộ lọc",
  /** `truncated=true`: BE chỉ trả các dòng cần làm trước; lọc chỉ chạy trên các dòng đang hiện. */
  truncated: (shown: number, total: number) =>
    `Đang hiện ${shown}/${total} — trợ lý trả các dòng cần làm trước, bộ lọc chỉ áp trên các dòng đang hiện.`,
  rowCount: (count: number) => `${count} dòng`,
  noLinkHint: "Chưa có màn hình để mở",
  none: "—",
} as const;

export const COLLECTIONS_LABELS = {
  pageTitle: ASSISTANT_NAV_LABELS.collections,
  searchPlaceholder: "Tìm hợp đồng, đơn, khách, người phụ trách…",
  column: {
    contract: "Hợp đồng",
    order: "Đơn hàng",
    customer: "Khách hàng",
    salesperson: "Người phụ trách",
    installment: "Đợt",
    amountDue: "Còn phải thu",
    dueDate: "Hạn",
    daysOverdue: "Quá hạn (ngày)",
    priority: "Ưu tiên",
    why: "Lý do",
  },
  priorityFilter: "Ưu tiên",
  emptyTitle: "Chưa có đợt cần thu",
  emptyDescription: "Không có đợt nào quá hạn hoặc tới hạn trong 7 ngày tới.",
  rowActions: (contract: string, label: string) => `Thao tác cho ${contract} ${label}`,
  viewInstallment: "Xem đợt",
  draftReminder: "Soạn nhắc nợ",
  draftTitle: "Soạn nhắc nợ",
  draftDescription: (contract: string, label: string, customer: string | null) =>
    [contract, label, customer].filter(Boolean).join(" · "),
  toneLabel: "Giọng văn",
  errorCopy: {
    pageTitle: ASSISTANT_NAV_LABELS.collections,
    notFoundTitle: "Không tìm thấy trang",
    notFoundDescription: "Trang Cần thu chưa được bật hoặc không tồn tại.",
    forbiddenDescription: "Bạn không có quyền xem các đợt thanh toán cần thu.",
    noReadDescription: "Bạn không có quyền xem các đợt thanh toán cần thu.",
  },
} as const;

export const FOLLOW_UPS_LABELS = {
  pageTitle: ASSISTANT_NAV_LABELS.followUps,
  searchPlaceholder: "Tìm mã lệnh, nhà sản xuất, đơn, khách…",
  column: {
    code: "Mã lệnh",
    producer: "Nhà sản xuất",
    reason: "Lý do",
    expectedCompletion: "Hạn hoàn thành",
    neededBy: "Ngày cần",
    daysLate: "Trễ (ngày)",
    // Ngắn để cột vừa 1366px (vòng sửa 2); ô hiện "đã nhận / tổng" số thùng
    cartons: "Đã nhận / tổng",
    affects: "Đơn bị ảnh hưởng",
  },
  reasonFilter: "Lý do",
  batch: (seq: number) => `Đợt ${seq}`,
  emptyTitle: "Chưa có lệnh cần đôn đốc",
  emptyDescription: "Không có lệnh sản xuất nào trễ, có nguy cơ trễ hoặc sắp tới hạn.",
  rowActions: (code: string) => `Thao tác cho ${code}`,
  viewOrder: "Xem lệnh",
  draftMessage: "Soạn tin gửi nhà sản xuất",
  draftTitle: "Soạn tin gửi nhà sản xuất",
  draftDescription: (code: string, producer: string | null) =>
    [code, producer].filter(Boolean).join(" · "),
  errorCopy: {
    pageTitle: ASSISTANT_NAV_LABELS.followUps,
    notFoundTitle: "Không tìm thấy trang",
    notFoundDescription: "Trang Cần đôn đốc chưa được bật hoặc không tồn tại.",
    forbiddenDescription: "Bạn không có quyền xem lệnh sản xuất cần đôn đốc.",
    noReadDescription: "Bạn không có quyền xem lệnh sản xuất cần đôn đốc.",
  },
} as const;
