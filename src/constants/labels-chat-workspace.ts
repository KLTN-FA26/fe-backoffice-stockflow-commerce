/**
 * Chat workspace (CHAT-HOP-DONG §4, D1, D12): the three-pane inbox of Sales — list, thread, customer context. Words of
 * the list, the thread header, the timeline and the composer. Dialog words live in `labels-chat-actions.ts`.
 */

import type { ChatConversationStatus } from "./labels-chat";

/** D12.1 `waitingOn`: who the conversation is waiting for now (derived by the BE). */
export const CHAT_WAITING_ON = [
  "SALES_CLAIM",
  "SALES",
  "CUSTOMER",
  "INTERNAL",
  "SUPERVISOR",
  "NONE",
] as const;
export type ChatWaitingOn = (typeof CHAT_WAITING_ON)[number];

/** D12.1 / §4.4: the waiting chip of a row; the person's name is added when the BE names one (`waitingFor`). */
export const CHAT_WAITING_ON_LABELS = {
  SALES_CLAIM: "Chờ Sale nhận",
  SALES: "Chờ Sale trả lời",
  CUSTOMER: "Chờ khách phản hồi",
  INTERNAL: "Chờ bộ phận khác",
  SUPERVISOR: "Chờ quản lý xử lý",
  NONE: "Không chờ ai",
} as const satisfies Record<ChatWaitingOn, string>;

/** The row's pill names the person when the BE does: "Chờ Quân trả lời", "Chờ quản lý Hà xử lý". */
export const CHAT_WAITING_FOR_LABELS = {
  SALES: (name: string) => `Chờ ${name} trả lời`,
  INTERNAL: (name: string) => `Chờ ${name} trả lời`,
  SUPERVISOR: (name: string) => `Chờ ${name} xử lý`,
} as const satisfies Partial<Record<ChatWaitingOn, (name: string) => string>>;

/**
 * D12.1 `sort` of `GET /chat/conversations`. The list has no sort control (owner feedback 2026-12-04): it keeps the BE
 * default, `UPDATED` (the row changed last first, owner decision SORT-COL-0303); PRIORITY, WAITING_LONGEST and RECENT
 * stay available.
 */
export const CHAT_SORTS = ["UPDATED", "PRIORITY", "WAITING_LONGEST", "RECENT"] as const;
export type ChatSort = (typeof CHAT_SORTS)[number];

/**
 * The order of every inbox tab when nothing asks for another - ONE constant, the same one the BE applies
 * (`InboxFilter.DEFAULT_SORT`): the list the client fetches, the rows it places live from the socket and the mock all
 * follow it. `UPDATED` = modifiedOrCreatedAt desc (owner CHAT-SORT-0512, "modified"); `RECENT` = last message activity desc.
 */
export const CHAT_DEFAULT_SORT: ChatSort = "UPDATED";

/** D8 `snoozed` filter of the list (for the caller's own snoozes). */
export const CHAT_SNOOZED_FILTERS = ["EXCLUDE", "ONLY", "INCLUDE"] as const;
export type ChatSnoozedFilter = (typeof CHAT_SNOOZED_FILTERS)[number];

/**
 * The list pane (§4.2 `ListPane`, `ListItem`), one row per customer (owner feedback 2026-12-04). Hints on screen are
 * 1–3 words; longer words are for screen readers only.
 */
export const CHAT_LIST_LABELS = {
  heading: "Hộp thư",
  pageTitle: "Hộp thư chat với khách",
  newConversation: "Nhắn khách",
  newConversationHint: "Mở hội thoại mới với một khách",
  search: "Tìm khách, mã đơn, nội dung…",
  searchAria: "Tìm trong tin nhắn",
  scopes: "Phạm vi hộp thư",
  quickFilters: "Lọc nhanh",
  quickUnread: "Chưa đọc",
  quickAwaitingReply: "Chờ tôi trả lời",
  quickOverdue: "Quá hạn",
  clearFilters: "Bỏ bộ lọc",
  listAria: "Danh sách khách",
  listRegion: "Hộp thư",
  customerConversations: (customer: string) => `Hội thoại của ${customer}`,
  conversationCount: (count: number) => `${count} hội thoại`,
  /** The chevron of a customer row: every conversation of the customer, whatever page, tab or status. */
  allConversations: (customer: string) => `Mọi hội thoại của ${customer}`,
  /** The ended conversations of an opened customer row. */
  older: (count: number) => `Cũ (${count})`,
  loadingConversations: "Đang tải",
  you: "Bạn",
  waitingForYou: "Chờ bạn trả lời",
  noPreview: "Chưa có tin nhắn",
  waiting: (duration: string) => `chờ ${duration}`,
  waitingOnYou: (duration: string) => `Chờ bạn ${duration}`,
  waitingAria: (duration: string, overdue: boolean) =>
    overdue ? `Khách đã chờ ${duration}, quá hạn` : `Khách đã chờ ${duration}`,
  mentioned: "Có người nhắc bạn",
  snoozedUntil: (time: string) => `Hẹn nhắc lúc ${time}`,
  requeued: "Quay lại hàng chờ, ưu tiên",
  overdue: "Quá hạn",
  internalOpen: (count: number) => `${count} câu hỏi nội bộ đang chờ`,
  emptyTitle: "Chưa có hội thoại",
  noMatchTitle: "Không có hội thoại khớp",
  loadError: "Không tải được hộp thư.",
  retry: "Thử lại",
  previous: "Trang trước",
  next: "Trang sau",
  customerChip: "Khách hàng",
  statusChip: "Trạng thái",
  scopeChip: "Xem",
  searchResults: "Kết quả tìm kiếm",
  searchEmptyTitle: "Không tìm thấy tin nhắn",
  searchEmpty: (q: string) => `Không có tin nào chứa “${q}”.`,
  clearSearch: "Xoá tìm kiếm",
  noteTag: "Ghi chú nội bộ ·",
  conversation: "Hội thoại",
} as const;

/** The thread pane (§4.2 `ThreadHeader`, `ThreadMoreMenu`, `Timeline`). */
export const CHAT_THREAD_LABELS = {
  placeholderTitle: "Chọn một hội thoại",
  region: "Hội thoại",
  owner: (name: string) => `Phụ trách: ${name}`,
  unassigned: "Chưa có Sale phụ trách",
  transfer: "Chuyển Sale",
  assign: "Phân công",
  resolve: "Đã giải quyết",
  more: "Thao tác khác",
  claim: "Nhận hội thoại",
  takeOver: "Tiếp quản",
  takeOverHint: "Bạn đang xem với vai trò giám sát. Tiếp quản để trả lời khách.",
  claimHint: "Hội thoại chưa có Sale phụ trách — nhận hội thoại để trả lời khách.",
  notYours: (name: string | null) =>
    name
      ? `Hội thoại do ${name} phụ trách — bạn chỉ ghi chú nội bộ được.`
      : "Hội thoại do người khác phụ trách — bạn chỉ ghi chú nội bộ được.",
  waitCustomer: "Chờ khách phản hồi",
  askInternal: "Hỏi bộ phận khác",
  escalate: "Chuyển quản lý",
  snooze: "Nhắc tôi sau",
  unsnooze: "Bỏ hẹn nhắc",
  reopen: "Mở lại",
  resume: "Tiếp tục trao đổi",
  attach: "Gắn chứng từ",
  showContext: "Thông tin khách",
  backToList: "Về hộp thư",
  loadOlder: "Tải tin cũ hơn",
  loadingOlder: "Đang tải…",
  loading: "Đang tải hội thoại…",
  loadError: "Không tải được hội thoại.",
  messagesError: "Không tải được tin nhắn.",
  noMessages: "Chưa có tin nhắn.",
  seen: (time: string) => `Khách đã xem · ${time}`,
  noteTag: "Ghi chú nội bộ · Khách không thấy",
  deleted: "Tin đã bị xoá",
  system: "Hệ thống",
  readOnly: "Bạn chỉ xem được hội thoại này.",
  ended: "Hội thoại đã kết thúc.",
  mergedInto: "Hội thoại này đã được gộp vào hội thoại khác.",
  openMergeTarget: "Mở hội thoại đích",
  mergedHistory: (subject: string) => `Tin nhắn của cuộc trò chuyện đã gộp «${subject}»`,
  mergedHistoryShow: "Xem tin nhắn",
  mergedHistoryHide: "Ẩn",
  mergedHistoryEmpty: "Không có tin nhắn.",
  snoozedBanner: (time: string) =>
    `Bạn đã hẹn nhắc lúc ${time}. Hội thoại ẩn khỏi danh sách tới lúc đó.`,
  escalatedTo: (name: string) => `Đang chờ ${name} xử lý`,
  dayToday: "Hôm nay",
  dayYesterday: "Hôm qua",
  documentInThread: "Chứng từ trong hội thoại",
} as const;

/** Composer (§4.2 `Composer`): the mode tabs carry their shortcut, as in the mockup. */
export const CHAT_COMPOSER_TOOL_LABELS = {
  attach: "Đính kèm tệp",
  attachAria: "Đính kèm file",
  canned: "Câu trả lời mẫu",
  mention: "Nhắc đồng nghiệp",
  sendHint: "để gửi",
  removeFile: "Bỏ tệp",
  draftKept: "Bản nháp được giữ riêng cho từng hội thoại.",
} as const;

/** D12.4 shortcuts; keys are shown as `kbd` chips. */
export const CHAT_SHORTCUT_LABELS = {
  reply: "R",
  note: "N",
  send: ["Ctrl", "Enter"] as const,
  search: "/",
  escape: "Esc",
  /** The empty thread pane's key legend (owner rule 2026-12-04: hints of 1–3 words). */
  legendAria: "Phím tắt",
  legend: [
    { keys: ["R"], label: "Trả lời" },
    { keys: ["N"], label: "Ghi chú" },
    { keys: ["Ctrl", "Enter"], label: "Gửi" },
    { keys: ["/"], label: "Tìm" },
  ],
} as const;

/** The context pane (§4.2 `ContextPane`, D13). */
export const CHAT_CONTEXT_PANE_LABELS = {
  region: "Thông tin khách hàng",
  title: "Thông tin khách hàng",
  taxCode: (code: string) => `MST ${code}`,
  code: "Mã khách",
  contact: "Người liên hệ",
  phoneEmail: "Điện thoại · E-mail",
  openOrders: "Đơn hàng đang mở",
  /** The open orders no deal of the conversation carries; the others are inside their deal below. */
  otherOpenOrders: "Đơn khác đang mở",
  viewAll: "Xem tất cả",
  noOpenOrders: "Không có đơn đang mở.",
  inThisConversation: "Đang nói trong hội thoại này",
  receivables: "Công nợ khách hàng",
  outstanding: "Tổng còn phải thu",
  overdue: (amount: string) => `Trong đó quá hạn ${amount}`,
  openCount: (count: number) => `${count} khoản đang mở`,
  noReceivable: "Khách không còn khoản phải thu.",
  sendTransfer: "Gửi thông tin chuyển khoản",
  documents: "Chứng từ trong hội thoại",
  noDocuments: "Chưa gắn chứng từ.",
  attach: "Gắn chứng từ",
  loadError: "Không tải được hồ sơ khách.",
  close: "Đóng thông tin khách",
} as const;

/** D12.2 log lines shown inline (staff only). `actor` is the short name ("Lan"), or "Hệ thống". */
export const CHAT_EVENT_TYPES = [
  "STATUS_CHANGED",
  "ASSIGNED",
  "CLAIMED",
  "TRANSFERRED",
  "QUEUED",
  "MERGED",
  "CONTEXT_ATTACHED",
  "SNOOZED",
  "UNSNOOZED",
  "INTERNAL_REQUEST_OPENED",
  "INTERNAL_REQUEST_ANSWERED",
  "INTERNAL_REQUEST_WITHDRAWN",
  "MESSAGE_MOVED",
] as const;
export type ChatEventType = (typeof CHAT_EVENT_TYPES)[number];

export const CHAT_EVENT_LABELS = {
  STATUS_CHANGED: (actor: string, to: ChatConversationStatus | null, label: string | null) =>
    to && label ? `${actor} chuyển trạng thái sang «${label}»` : `${actor} đổi trạng thái`,
  ASSIGNED: (actor: string, target: string | null) =>
    target ? `${actor} giao hội thoại cho ${target}` : `${actor} giao hội thoại`,
  CLAIMED: (actor: string) => `${actor} nhận hội thoại`,
  TRANSFERRED: (actor: string, target: string | null) =>
    target ? `${actor} chuyển hội thoại cho ${target}` : `${actor} chuyển hội thoại`,
  QUEUED: () => "Hội thoại vào hàng chờ",
  MERGED_INTO: (actor: string) => `${actor} gộp hội thoại này vào hội thoại khác`,
  MERGED_FROM: (actor: string) => `${actor} gộp một hội thoại khác vào đây`,
  CONTEXT_ATTACHED: (actor: string) => `${actor} gắn chứng từ vào hội thoại`,
  SNOOZED: (actor: string) => `${actor} hẹn nhắc lại sau`,
  UNSNOOZED: (actor: string) => `${actor} bỏ hẹn nhắc`,
  UNSNOOZED_CUSTOMER: () => "Khách nhắn tin, hẹn nhắc kết thúc",
  INTERNAL_REQUEST_OPENED: (actor: string, target: string | null) =>
    target ? `${actor} hỏi ${target} (câu hỏi nội bộ)` : `${actor} gửi câu hỏi nội bộ`,
  INTERNAL_REQUEST_ANSWERED: (actor: string) => `${actor} đã trả lời câu hỏi nội bộ`,
  INTERNAL_REQUEST_WITHDRAWN: (actor: string, target: string | null) =>
    target ? `${actor} rút câu hỏi gửi ${target}` : `${actor} rút câu hỏi nội bộ`,
  /** BE `ChatMessageMoves`: the source's line carries `toConversation`, the project thread's `fromConversation`. */
  MESSAGE_MOVED_TO: (actor: string) => `Tin được chuyển đến hội thoại dự án bởi ${actor}`,
  MESSAGE_MOVED_FROM: (actor: string) =>
    `Tin được chuyển từ hội thoại chung của khách bởi ${actor}`,
} as const;
