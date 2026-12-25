/**
 * Nhãn tiếng Việt của Sale phụ trách khách (kế hoạch sales-owner §3, §10; hợp đồng API "FE screens"). Một chỗ cho mọi
 * màn: thẻ trên trang khách, cột danh sách khách, Phân công khách, Lịch người thay, Khách tiềm năng, Yêu cầu đổi Sale.
 */

import type {
  LeadStatus,
  OwnerChangeRequestStatus,
  SalesOwnerChangeReason,
  SalesOwnerState,
} from "./sales-owner";

export const SALES_OWNER_STATE_LABELS: Record<SalesOwnerState, string> = {
  ASSIGNED: "Đã có người phụ trách",
  NEEDS_ASSIGNMENT: "Cần giao người phụ trách",
  UNASSIGNED: "Chưa có người phụ trách",
};

/** Trang "Phân công khách": hai nhóm khách chờ giao và các khối trống. */
export const ASSIGNMENT_LABELS = {
  groupBy: "Nhóm khách chờ giao",
  /** Tên nhóm ngắn hơn trạng thái: đứng cạnh tiêu đề đã nói "cần giao người phụ trách". */
  groups: { NEEDS_ASSIGNMENT: "Cần giao lại", UNASSIGNED: "Chưa có Sale" },
  groupCount: (label: string, count: number) => `${label} (${count})`,
  none: {
    NEEDS_ASSIGNMENT: "Không có khách nào cần giao lại.",
    UNASSIGNED: "Mọi khách đã có Sale phụ trách.",
  },
  loadFailed: "Không tải được danh sách khách.",
  customer: "Khách hàng",
  formerOwner: "Người cũ",
  formerSince: "Từ ngày",
  customerSince: "Khách từ ngày",
  rowActions: (name: string) => `Thao tác với ${name}`,
  assign: "Giao người phụ trách",
  transferAllOf: (name: string) => `Chuyển mọi khách của ${name}`,
  batches: {
    title: "Lô chuyển tạm",
    none: "Không có lô nào đang chuyển tạm.",
    loadFailed: "Không tải được các lô chuyển tạm.",
    rowActions: (name: string) => `Thao tác với lô của ${name}`,
    columns: {
      from: "Của Sale",
      to: "Người nhận",
      reason: "Lý do",
      held: "Khách còn giữ",
      createdAt: "Ngày chuyển",
    },
    returnedOn: (date: string) => `Đã trả ${date}`,
    returnTo: (name: string) => `Trả lại cho ${name}`,
    close: "Đóng",
  },
} as const;

/** Bảng tải Sale: tên cột nói rõ con số đếm gì, để không ai đọc nhầm với danh sách cùng tên. */
export const WORKLOAD_LABELS = {
  title: "Bảng tải Sale",
  columns: {
    name: "Sale",
    customers: "Khách phụ trách",
    customersWithOpenOrders: "Có đơn đang chạy",
    openQuotes: "Báo giá mở",
    contractsAwaitingSignature: "HĐ chờ ký",
    openConversations: "Hội thoại mở",
    overdueConversations: "Trễ hạn",
    /** 14 BR-26: hợp đồng ký trong 30 ngày, tính cho Sale ghi trên hợp đồng. */
    revenue30d: "Giá trị HĐ ký 30 ngày",
    newCustomersThisMonth: "Khách mới / sức chứa",
  },
  openCustomers: (name: string, count: number) => `${count} khách do ${name} phụ trách`,
  caption: "HĐ chờ ký gồm chờ khách ký và chờ công ty ký",
  captionNoChat: "Chưa có số hội thoại từ chat.",
  empty: "Chưa có Sale nào đang làm",
} as const;

/** Trang "Lịch người thay" (BR-S07). */
export const COVERS_LABELS = {
  createTooltip: "Lập lịch thay",
  createAria: "Tạo mới lịch người thay",
  tabsLabel: "Lịch theo hiệu lực",
  tabs: { all: "Tất cả", valid: "Còn hiệu lực" },
  /** Hợp đồng (review S3): ngoài quản lý, BE chỉ trả lịch mà người xem là người vắng hoặc người thay. */
  note: {
    manager: "Người thay nhận mọi việc với khách của Sale vắng, tối đa 60 ngày.",
    sales: "Lịch bạn vắng hoặc bạn lo thay cho người khác.",
  },
  empty: {
    manager: "Chưa có lịch người thay nào",
    sales: "Bạn chưa có lịch vắng hay lịch lo thay cho ai",
    valid: "Không có lịch còn hiệu lực",
    validHint: "Lịch đã hết hoặc đã huỷ nằm ở tab Tất cả.",
    showAll: "Xem tất cả lịch",
  },
} as const;

export const SALES_OWNER_CHANGE_REASON_LABELS: Record<SalesOwnerChangeReason, string> = {
  CREATED_BY_SALES: "Sale tạo hồ sơ",
  LEAD_CONVERTED: "Từ khách tiềm năng",
  CLAIMED_FROM_QUEUE: "Nhận từ hàng chờ chat",
  STAFF_LEFT: "Sale nghỉ việc",
  WORKLOAD: "Chia lại tải",
  CUSTOMER_REQUEST: "Khách yêu cầu",
  REGION: "Đổi khu vực",
  TEMPORARY_LEAVE: "Tạm thời, chờ Sale quay lại",
  RETURN_FROM_LEAVE: "Trả lại sau khi nghỉ",
  BACKFILL: "Điền từ dữ liệu cũ",
  OTHER: "Khác",
};

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: "Mới",
  ASSIGNED: "Đã giao",
  CONTACTED: "Đã liên hệ",
  CONVERTED: "Đã thành khách",
  DISQUALIFIED: "Đã loại",
};

export const OWNER_CHANGE_REQUEST_STATUS_LABELS: Record<OwnerChangeRequestStatus, string> = {
  PENDING: "Chờ quyết định",
  APPROVED: "Đã đồng ý",
  REJECTED: "Đã từ chối",
  WITHDRAWN: "Khách đã rút",
};

/** Lý do khách nêu (§10.5); mã lạ hiện nguyên văn. */
export const OWNER_CHANGE_REQUEST_REASON_LABELS: Readonly<Record<string, string>> = {
  SLOW_RESPONSE: "Phản hồi chậm",
  NOT_SATISFIED: "Không hài lòng cách tư vấn",
  PREFER_KNOWN_CONTACT: "Muốn làm việc với người quen",
  OTHER: "Khác",
};

/** Sản phẩm quan tâm của form mở tài khoản (§10.7); mã lạ hiện nguyên văn. */
export const LEAD_INTEREST_LABELS: Readonly<Record<string, string>> = {
  CUP: "Ly",
  BOX: "Hộp",
  BAG: "Túi",
  BOWL: "Tô",
};

export const SALES_OWNER_LABELS = {
  nav: {
    assignment: "Phân công khách",
    covers: "Lịch người thay",
    leads: "Khách tiềm năng",
    requests: "Yêu cầu đổi Sale",
  },
  card: {
    title: "Sale phụ trách",
    since: "Từ ngày",
    change: "Đổi người phụ trách",
    assign: "Giao người phụ trách",
    formerOwner: "Người cũ",
    left: "(đã nghỉ)",
    none: "Chưa có",
    coverLine: (name: string, until: string | null) =>
      until ? `Đang có ${name} lo thay tới ${until}.` : `Đang có ${name} lo thay.`,
    loadError: "Không tải được người phụ trách.",
  },
  history: {
    tab: "Lịch sử phụ trách",
    empty: "Chưa có lần giao / đổi người phụ trách nào.",
    loadError: "Không tải được lịch sử phụ trách.",
    nobody: "Chưa có ai",
  },
  list: {
    column: "Sale phụ trách",
    mine: "Khách của tôi",
    needsAssignment: "Cần giao người phụ trách",
    bySales: "Sale phụ trách",
    /** D41: khách cũ chưa có MST — không bắt bổ sung, chỉ gắn cờ (lọc `taxCodeMissing=true`). */
    taxCodeMissing: "Thiếu MST",
    taxCodeMissingHint: "Khách cũ chưa có mã số thuế",
  },
  picker: {
    paused: "tạm dừng nhận khách",
    onLeave: "đang nghỉ",
    coverBy: (name: string) => `${name} lo thay`,
    /** D42 `GET /customers/sales-agents` trả ngày về, không trả tên người thay. */
    onLeaveUntil: (until: string) => `đang nghỉ tới ${until}`,
    empty: "Không có Sale đang làm.",
    suggested: "gợi ý",
  },
  dialog: {
    title: "Đổi người phụ trách",
    assignTitle: "Giao người phụ trách",
    description: (customer: string) =>
      `Hội thoại đang mở và thông báo của ${customer} đi theo người mới. Doanh số đã chốt vẫn thuộc người cũ.`,
    sales: "Sale phụ trách mới",
    salesPlaceholder: "Chọn Sale",
    reason: "Lý do",
    reasonPlaceholder: "Chọn một lý do",
    note: "Ghi chú",
    notify: "Báo cho khách trong chat",
    notifyHint: "Khách nhận tin “Từ nay anh/chị được … hỗ trợ”. Bỏ chọn khi đổi nội bộ.",
    submit: "Lưu",
    sameOwner: "Khách đang do Sale này phụ trách.",
  },
} as const;
