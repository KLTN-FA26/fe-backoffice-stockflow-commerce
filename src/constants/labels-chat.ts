/**
 * Chat Sale ↔ khách (docs 16, BE `chat` module origin/develop 438fe6fb) — trạng thái hội thoại, loại thẻ,
 * nhãn tiếng Việt. File riêng, import qua `@/constants`.
 */

/** BE `ConversationStatus`. Kết thúc = RESOLVED / AUTO_CLOSED / CLOSED. */
export const CHAT_CONVERSATION_STATUSES = [
  "NEW",
  "QUEUED",
  "ASSIGNED",
  "ACTIVE",
  "WAITING_ON_CUSTOMER",
  "WAITING_ON_INTERNAL",
  "ESCALATED",
  "RESOLVED",
  "REOPENED",
  "AUTO_CLOSED",
  "CLOSED",
] as const;
export type ChatConversationStatus = (typeof CHAT_CONVERSATION_STATUSES)[number];

/**
 * CHAT-HOP-DONG D1: every label says who or what is waited on ("Đã giao" collided with goods delivered, 09 / 17).
 * The enum constants stay; the storefront words its own column of the same table.
 */
export const CHAT_STATUS_LABELS = {
  NEW: "Đang chuyển cho Sale",
  QUEUED: "Chờ Sale nhận",
  ASSIGNED: "Chờ Sale trả lời",
  ACTIVE: "Đang trao đổi",
  WAITING_ON_CUSTOMER: "Chờ khách phản hồi",
  WAITING_ON_INTERNAL: "Chờ bộ phận khác",
  ESCALATED: "Chờ quản lý xử lý",
  RESOLVED: "Đã giải quyết",
  REOPENED: "Khách mở lại, chờ Sale",
  AUTO_CLOSED: "Tự đóng (khách không phản hồi)",
  CLOSED: "Đã đóng hẳn",
} as const satisfies Record<ChatConversationStatus, string>;

/** D1 derived label: a CLOSED conversation with `mergedIntoId`. */
export const CHAT_MERGED_STATUS_LABEL = "Đã gộp vào hội thoại khác";

/**
 * Status-map key whose tone is the D1 tone of each status (no new colour): neutral, warning, info, positive, neutral,
 * warning, danger, positive, info, muted, muted.
 */
export const CHAT_STATUS_TONE_KEY = {
  NEW: "Draft",
  QUEUED: "On Hold",
  ASSIGNED: "Sent",
  ACTIVE: "Active",
  WAITING_ON_CUSTOMER: "Pending",
  WAITING_ON_INTERNAL: "Waiting on Internal",
  ESCALATED: "Disputed",
  RESOLVED: "Completed",
  REOPENED: "Sent",
  AUTO_CLOSED: "Closed",
  CLOSED: "Closed",
} as const satisfies Record<ChatConversationStatus, string>;

export const CHAT_ENDED_STATUSES = [
  "RESOLVED",
  "AUTO_CLOSED",
  "CLOSED",
] as const satisfies readonly ChatConversationStatus[];

/** BE `CardKind` + nhãn thẻ. */
export const CHAT_CARD_LABELS: Readonly<Record<string, string>> = {
  QUOTE_REQUEST: "Yêu cầu báo giá",
  QUOTE: "Báo giá",
  CONTRACT: "Hợp đồng",
  PAYMENT_INFO: "Thông tin chuyển khoản",
  PAYMENT_REMINDER: "Nhắc thanh toán",
  SAMPLE_APPROVAL: "Duyệt mẫu",
  INVOICE: "Hoá đơn",
  ORDER_STATUS: "Trạng thái đơn",
  PRODUCTION_PROGRESS: "Tiến độ sản xuất",
  CSAT_SURVEY: "Đánh giá hỗ trợ",
  // CHAT-HOP-DONG D11: after-sales cards (read-only for both sides; the order module decides)
  CANCELLATION_REQUEST: "Yêu cầu huỷ đơn",
  RETURN_REQUEST: "Yêu cầu trả hàng",
  DELIVERY_FAILURE: "Giao không thành công",
};

/** BE `CardState`. */
export const CHAT_CARD_STATE_LABELS: Readonly<Record<string, string>> = {
  OPEN: "Đang mở",
  ACTED: "Đã xử lý",
  SUPERSEDED: "Đã thay bằng bản mới",
  EXPIRED: "Hết hiệu lực",
  CANCELLED: "Đã huỷ",
  CLOSED: "Đã đóng",
};

/** BE `ContextKind` → nhãn chứng từ. */
export const CHAT_CONTEXT_LABELS: Readonly<Record<string, string>> = {
  PRODUCT: "Sản phẩm",
  VARIANT: "Quy cách",
  CUSTOMER_SKU: "SKU riêng",
  DESIGN: "Thiết kế",
  DESIGN_PROJECT: "Dự án thiết kế",
  QUOTE: "Báo giá",
  ORDER: "Đơn hàng",
  CONTRACT: "Hợp đồng",
  // F18: the glossary's name; "lệnh sản xuất" is the old, different concept
  PRODUCTION_ORDER: "Đơn sản xuất",
  EINVOICE: "Hoá đơn điện tử",
};

/** Trạng thái ngữ cảnh VARIANT (BE `ContextResolver`, kltn-docs 16 — chat theo quy cách trên sàn, chốt 2026-12-02). */
export const CHAT_VARIANT_CONTEXT_STATUS_LABELS: Readonly<Record<string, string>> = {
  PUBLISHED: "Đang trên sàn",
  UNLISTED: "Không còn trên sàn",
};

/**
 * Inbox scopes (S1; CHAT-HOP-DONG §4.2). `mine`, `unassigned`, `overdue` are BE flags of the same name; `mentions` is
 * `mentioned=true` (D12.5) and `snoozed` is `snoozed=ONLY` (D8). The list's bar shows only Của tôi · Chưa nhận · Tất cả
 * (owner feedback 2026-12-04): "Quá hạn" is a quick filter there, "Được nhắc" is an "@" mark on the row (an old link
 * still opens it), and there is no "Đã hẹn" view: a snoozed conversation comes back to "Của tôi" at its time.
 * "Tất cả" only for a chat supervisor (`chat-supervision:READ`, HOP-DONG-API-1 §E3).
 */
export const CHAT_INBOX_SCOPES = [
  "mine",
  "unassigned",
  "overdue",
  "mentions",
  "snoozed",
  "all",
] as const;
export type ChatInboxScope = (typeof CHAT_INBOX_SCOPES)[number];
export const CHAT_INBOX_SCOPE_LABELS = {
  mine: "Của tôi",
  unassigned: "Chưa nhận",
  overdue: "Quá hạn",
  mentions: "Được nhắc",
  snoozed: "Đã hẹn",
  all: "Tất cả",
} as const satisfies Record<ChatInboxScope, string>;

/**
 * Phạm vi đọc chat (HOP-DONG-API-1 §C-C, §E3; QUYET-DINH A1-A5): hội thoại người xem không đọc được BE trả 404 như một
 * id không tồn tại; người được @nhắc phải đọc được hội thoại (409 `CHAT_MENTION_NOT_READER`).
 */
export const CHAT_READ_SCOPE_LABELS = {
  notFound: "Không tìm thấy hội thoại hoặc bạn không còn phụ trách khách này",
  backToInbox: "Về hộp thư",
  noneReadable: "Không có hội thoại bạn xem được",
  noneReadableHint: "Hội thoại của khách bạn phụ trách, đang lo thay hoặc được giao sẽ hiện ở đây.",
  /** Cờ URL `unread=1` → BE `unread=true` (C-1). */
  unreadOnly: "Chưa đọc",
  customerChip: "Khách",
  /**
   * Cờ URL `awaitingReply=1` → BE `awaitingReply=true` (ô "Khách đang chờ trả lời"): hội thoại còn mở mà mình phải trả
   * lời — được giao, hoặc của khách mình phụ trách / lo thay hôm nay — có tin của KHÁCH mình chưa đọc.
   */
  awaitingReplyChip: "Việc",
  awaitingReply: "Khách đang chờ trả lời",
  mentionNotReader: (names: string) =>
    `${names} không xem được hội thoại này nên không nhắc tên được — hãy chuyển hội thoại cho người đó.`,
  someone: "Một người được nhắc",
} as const;

/** Socket chat chưa nối (hoặc không có `NEXT_PUBLIC_WS_URL`): hội thoại cập nhật bằng polling 5 giây. */
export const CHAT_POLL_MS = 5_000;
/** Số chưa đọc trên menu (S22) đọc thưa hơn: chỉ là huy hiệu. */
export const CHAT_BADGE_POLL_MS = 30_000;
/**
 * Socket chat đang nối (FE fix list A.3): sự kiện STOMP cập nhật màn hình, polling chỉ còn là lưới an toàn (BE đẩy
 * "best effort" — `ChatBroadcaster`), 30–60 giây và dừng khi tab ẩn.
 */
export const CHAT_LIVE_POLL_MS = 45_000;
/** Gộp các lần tải lại do một loạt sự kiện socket gần nhau thành một. */
export const CHAT_REALTIME_COALESCE_MS = 250;

/** Tìm trong tin nhắn (S21): 2–200 ký tự sau khi bỏ khoảng trắng hai đầu, BE trả 400 nếu sai. */
export const CHAT_SEARCH_MIN = 2;
export const CHAT_SEARCH_MAX = 200;

/**
 * Documents Sales attach to a conversation (S13, 16 BR-02): all nine BE `ContextKind`s (F17, D12.6), picked from
 * `GET /chat/customers/{id}/documents`, never typed. Order = order of the kind picker.
 */
export const CHAT_ATTACHABLE_CONTEXTS = [
  "ORDER",
  "QUOTE",
  "CONTRACT",
  "PRODUCTION_ORDER",
  "DESIGN",
  "DESIGN_PROJECT",
  "CUSTOMER_SKU",
  "PRODUCT",
  "EINVOICE",
] as const;
export type ChatAttachableContext = (typeof CHAT_ATTACHABLE_CONTEXTS)[number];

/** @nhắc đồng nghiệp trong ghi chú nội bộ (BE-11 `GET /chat/staff`). */
export const CHAT_MENTION_LABELS = {
  pickerLabel: "Chọn người được nhắc",
  searching: "Đang tìm…",
  loadError: "Không tải được danh sách nhân viên.",
  noMatch: "Không có nhân viên khớp.",
  /** BE chỉ trả id người được nhắc, không trả tên. */
  mentionedCount: (count: number) => `Nhắc ${count} người`,
} as const;
/** Chờ người gõ dừng trước khi tìm người để @nhắc (api-conventions §9.6). */
export const CHAT_MENTION_DEBOUNCE_MS = 300;

/** Thông báo từ socket chat (A.3). */
export const CHAT_REALTIME_LABELS = {
  mentioned: (sender: string | null | undefined) =>
    sender ? `${sender} nhắc bạn trong ghi chú nội bộ` : "Bạn được nhắc trong một ghi chú nội bộ",
} as const;

/**
 * BO-UX-44: đổi trạng thái bằng ĐỘNG TỪ (khác nhãn trạng thái ở chấm màu). Chỉ các đích Sale đổi tay (BE
 * `Conversation.askedForByHand`); RESOLVED kết thúc hội thoại nên phải xác nhận.
 */
export const CHAT_STATUS_MOVE_LABELS = {
  ACTIVE: "Tiếp tục trao đổi",
  WAITING_ON_CUSTOMER: "Chờ khách phản hồi",
  WAITING_ON_INTERNAL: "Hỏi bộ phận khác…",
  ESCALATED: "Chuyển quản lý…",
  RESOLVED: "Đã giải quyết",
} as const satisfies Partial<Record<ChatConversationStatus, string>>;
export const CHAT_STATUS_MENU_LABELS = {
  trigger: "Đổi trạng thái",
  resolveTitle: "Đánh dấu hội thoại đã giải quyết?",
  resolveDescription:
    "Hội thoại kết thúc, câu hỏi nội bộ còn mở được rút và khách được mời đánh giá. Khách vẫn mở lại được trong thời gian ngắn sau đó.",
  resolveConfirm: "Đã giải quyết",
} as const;

/** BO-UX-43: ô soạn nói rõ tin đi đâu — bằng chữ và biểu tượng, không chỉ bằng màu. */
export const CHAT_COMPOSER_LABELS = {
  modeGroup: "Loại tin",
  replyMode: "Trả lời khách",
  noteMode: "Ghi chú nội bộ",
  replyBanner: "Khách sẽ đọc được tin này.",
  noteBanner: "Ghi chú nội bộ — khách không thấy.",
  replyField: "Tin nhắn cho khách",
  noteField: "Ghi chú nội bộ",
  replyPlaceholder: "Trả lời khách — khách sẽ đọc được tin này…",
  notePlaceholder: "Ghi chú nội bộ — khách không thấy, gõ @ để nhắc đồng nghiệp…",
  sendReply: "Gửi cho khách",
  sendNote: "Lưu ghi chú",
  mentionInReply:
    "Tin này sẽ gửi cho khách nhưng có @nhắc đồng nghiệp. Bạn định viết ghi chú nội bộ?",
  switchToNote: "Chuyển sang ghi chú nội bộ",
} as const;

/** BO-UX-6: không bao giờ hiện mã BE thô khi thiếu nhãn. */
export const CHAT_UNKNOWN_LABELS = {
  card: "Thẻ",
  state: "Không rõ trạng thái",
  designStatus: "Chưa rõ trạng thái thiết kế",
} as const;

/** BO-UX-48: khoá status-map cho chấm trạng thái của thẻ (BE `CardState`), lấy tone chứ không tự tô màu. */
export const CHAT_CARD_STATE_TONE_KEY: Readonly<Record<string, string>> = {
  OPEN: "Sent",
  ACTED: "Completed",
  SUPERSEDED: "Superseded",
  EXPIRED: "Expired",
  CANCELLED: "Cancelled",
  CLOSED: "Closed",
};

/** "Đã xử lý" theo nghĩa của từng loại thẻ (BE `CardActions`): khách chấp nhận báo giá, ký hợp đồng, trả đợt… */
export const CHAT_CARD_ACTED_LABELS: Readonly<Record<string, string>> = {
  QUOTE_REQUEST: "Đã lập báo giá",
  QUOTE: "Khách đã chấp nhận",
  CONTRACT: "Đã ký",
  PAYMENT_INFO: "Đã thanh toán",
  PAYMENT_REMINDER: "Đã thanh toán",
  SAMPLE_APPROVAL: "Khách đã trả lời",
  CSAT_SURVEY: "Khách đã đánh giá",
  // D11 state mapping: APPROVED / RESOLVED / REDELIVERED / ARRIVED → ACTED
  CANCELLATION_REQUEST: "Đã duyệt huỷ",
  RETURN_REQUEST: "Đã hoàn tất trả hàng",
  DELIVERY_FAILURE: "Đã giao lại",
  PRODUCTION_PROGRESS: "Hàng đã về đủ",
};

/**
 * FE-9: thẻ báo giá ở trạng thái ACTED có ba kết cục (BE `DocumentCards`: ACCEPTED, CHANGES_REQUESTED, CONVERTED) — đọc
 * theo `payload.status`. ACCEPTED (và trạng thái lạ) giữ nhãn chung "Khách đã chấp nhận" của `CHAT_CARD_ACTED_LABELS`.
 * `toneKey` là khoá status-map: khách yêu cầu sửa là việc Sale phải làm tiếp (tone cảnh báo).
 */
export const CHAT_QUOTE_ACTED_VIEW: Readonly<Record<string, { label: string; toneKey: string }>> = {
  CHANGES_REQUESTED: { label: "Khách yêu cầu sửa", toneKey: "Waiting on Internal" },
  CONVERTED: { label: "Đã lên đơn", toneKey: "Converted" },
};

/** BO-UX-45: thẻ chuyển khoản — cùng các trường ở hộp xem trước và ở thẻ trong hội thoại. */
export const CHAT_TRANSFER_LABELS = {
  bank: "Ngân hàng",
  account: "Số tài khoản",
  holder: "Chủ tài khoản",
  amount: "Số tiền",
  content: "Nội dung CK",
  dueDate: "Hạn trả",
  project: "Dự án",
  noBank: "Chưa cấu hình tài khoản ngân hàng của công ty.",
  qrLabel: "Mã VietQR chuyển khoản",
  qrCaption: "Quét bằng ứng dụng ngân hàng: tài khoản, số tiền và nội dung được điền sẵn.",
  previewTitle: "Khách sẽ nhận thẻ này",
  previewLoading: "Đang tải bản xem trước…",
  previewError:
    "Không tải được bản xem trước. Bạn vẫn gửi được: hệ thống tự điền thẻ từ đợt đã chọn.",
  previewNoQr: "Mã VietQR được tạo khi gửi thẻ.",
  pickFirst: "Chọn đợt để xem trước thẻ.",
} as const;

/** BO-UX-46 / BO-UX-47: trợ năng của khung tin và hộp thư. */
export const CHAT_A11Y_LABELS = {
  messageRegion: "Tin nhắn của hội thoại",
  messageList: "Tin nhắn",
  newMessagesLog: "Tin mới",
  jumpToNew: "Có tin mới",
  jumpToNewAria: "Có tin mới — cuộn xuống tin mới nhất",
  customer: "Khách",
  system: "Hệ thống",
  attachment: "tệp đính kèm",
  newMessage: (sender: string, preview: string) => `Tin mới từ ${sender}: ${preview}`,
  unreadBadge: (count: number) => `${count} tin chưa đọc`,
} as const;

/** Trang "Câu trả lời mẫu" — bảng ERP (backoffice-erp-ui A). */
export const CHAT_CANNED_LABELS = {
  title: "Câu trả lời mẫu",
  createAria: "Tạo mới câu trả lời mẫu",
  createTooltip: "Thêm câu trả lời mẫu",
  createDenied: "Bạn không có quyền thêm câu trả lời mẫu.",
  readDenied: "Bạn chưa có quyền xem câu trả lời mẫu.",
  searchPlaceholder: "Tìm theo tiêu đề, nội dung, phím tắt…",
  searchSummary: "Tìm kiếm chính",
  searchFields: "Trường search",
  searchFieldsValue: "Tiêu đề · Nội dung · Phím tắt",
  columnSearch: "Search trong cột",
  unused: "Chưa dùng",
  categoryFilter: "Tìm theo nhóm…",
  titleFilter: "Tìm theo tiêu đề hoặc phím tắt…",
  bodyFilter: "Tìm trong nội dung…",
  columns: {
    title: "Tiêu đề",
    category: "Nhóm",
    scope: "Phạm vi",
    body: "Nội dung",
    actions: "Thao tác",
  },
  shared: "Dùng chung",
  own: "Của tôi",
  edit: "Sửa câu mẫu",
  remove: "Xoá câu mẫu",
  sharedLocked: "Mẫu dùng chung — chỉ người giám sát sửa / xoá được.",
  caption: "Câu trả lời mẫu của bạn và mẫu dùng chung",
  emptyTitle: "Chưa có câu trả lời mẫu",
  emptyDescription: "Câu mẫu giúp trả lời nhanh những câu hỏi lặp lại.",
  noMatchTitle: "Không có câu mẫu khớp",
  noMatchDescription: "Thử đổi từ khoá hoặc bỏ lọc nhóm.",
  clearFilters: "Bỏ bộ lọc",
  retry: "Thử lại",
} as const;

/** UI/UX bo-32, bo-33: dòng hộp thư và khối chứng từ đang mở ở panel khách. */
export const CHAT_INBOX_LABELS = {
  overdue: "Quá hạn",
  unassigned: "Chưa phân công",
  orderStatus: (orderNumber: string, status: string) => `Đơn ${orderNumber}: ${status}`,
  shipment: "Lô giao",
  openDocuments: "Báo giá / đơn đang mở",
  noOpenDocuments: "Không có báo giá hay đơn đang mở.",
  installments: "Đợt còn phải thu",
  noInstallments: "Không có.",
  installment: (seq: number) => `đợt ${seq}`,
  dueOn: (date: string) => `hạn ${date}`,
} as const;

/**
 * Báo giá còn chờ khách / Sale (BE `QuoteStatus`): nháp, đã gửi, yêu cầu sửa, đã chấp nhận chưa lên đơn. Hết hiệu lực,
 * đã huỷ, đã tạo đơn là xong.
 */
export const CHAT_OPEN_QUOTE_STATUSES: readonly string[] = [
  "DRAFT",
  "SENT",
  "CHANGES_REQUESTED",
  "ACCEPTED",
];

/** Đơn đã xong (BE `OrderStatus`): đã giao, hoàn tất, huỷ, đóng, trả / hoàn tiền — mọi trạng thái khác là đang chạy. */
export const CHAT_CLOSED_ORDER_STATUSES: readonly string[] = [
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
  "CLOSED",
  "RETURNED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
];
