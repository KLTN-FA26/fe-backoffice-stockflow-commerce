/**
 * Chat workspace actions (CHAT-HOP-DONG D4, D6–D9, D11, §3.5): dialogs of the thread, the internal-question pages,
 * the four after-sales cards and the error codes added by the overhaul.
 */

/** D6: escalation names its supervisor. */
export const CHAT_ESCALATE_LABELS = {
  title: "Chuyển quản lý xử lý",
  description: (name: string | null) =>
    name
      ? `${name} sẽ nhận và xử lý tiếp. Ghi rõ lý do.`
      : "Chọn người giám sát sẽ nhận và xử lý tiếp. Ghi rõ lý do.",
  target: "Người giám sát",
  targetPlaceholder: "Chọn người giám sát…",
  targetSearch: "Tìm theo tên…",
  online: "Đang trực tuyến",
  noSupervisor: "Chưa có người giám sát chat đang hoạt động.",
  reason: "Lý do",
  reasonPlaceholder: "Vì sao cần quản lý xử lý?",
  submit: "Chuyển quản lý",
  done: "Đã chuyển cho quản lý.",
} as const;

/** D4: a question to a named colleague (they never read the conversation, 16 BR-16). */
export const CHAT_ASK_INTERNAL_LABELS = {
  title: "Hỏi bộ phận khác",
  description:
    "Câu hỏi gửi tới một người cụ thể. Người được hỏi chỉ thấy câu hỏi và chứng từ liên quan, không đọc hội thoại.",
  person: "Người được hỏi",
  personPlaceholder: "Gõ tên đồng nghiệp…",
  personSearch: "Tìm theo tên hoặc bộ phận…",
  noPerson: "Không có người khớp.",
  question: "Câu hỏi",
  questionPlaceholder:
    "Ví dụ: Đơn SO-… đã nhập kho bao nhiêu thùng, giao trước một phần được không?",
  context: "Về chứng từ (không bắt buộc)",
  contextNone: "Không gắn chứng từ",
  wait: "Chuyển hội thoại sang «Chờ bộ phận khác»",
  submit: "Gửi câu hỏi",
  done: "Đã gửi câu hỏi nội bộ.",
} as const;

/** S13 / D12.6 "Gắn chứng từ" (all nine kinds). */
export const CHAT_ATTACH_LABELS = {
  title: "Gắn chứng từ",
  description: "Chứng từ gắn vào hội thoại để Sale khác mở cuộc trò chuyện là thấy ngay.",
  submit: "Gắn",
  kind: "Loại chứng từ",
  document: "Chứng từ",
  placeholder: "Chọn chứng từ",
  search: "Gõ số chứng từ hoặc tên…",
  loading: "Đang tải…",
  none: "Khách không có chứng từ loại này chưa gắn.",
} as const;

/** D8 snooze presets; "tomorrow" and "next Monday" open at the business-hours opening. */
export const CHAT_SNOOZE_PRESETS = ["IN_1H", "IN_3H", "TOMORROW", "NEXT_MONDAY", "CUSTOM"] as const;
export type ChatSnoozePreset = (typeof CHAT_SNOOZE_PRESETS)[number];
export const CHAT_SNOOZE_LABELS = {
  title: "Nhắc tôi sau",
  description:
    "Hội thoại ẩn khỏi danh sách của bạn tới giờ hẹn và quay lại ngay khi khách nhắn. Đồng hồ phản hồi vẫn chạy.",
  presets: {
    IN_1H: "Sau 1 giờ",
    IN_3H: "Sau 3 giờ",
    TOMORROW: "Sáng mai",
    NEXT_MONDAY: "Sáng thứ Hai tới",
    CUSTOM: "Chọn giờ",
  },
  custom: "Giờ hẹn",
  window: "Hẹn nhắc trong khoảng 5 phút đến 30 ngày.",
  submit: "Hẹn nhắc",
  done: "Đã hẹn nhắc.",
  undone: "Đã bỏ hẹn nhắc.",
} as const;

/** D9 Sales reopen. */
export const CHAT_REOPEN_LABELS = {
  done: "Đã mở lại hội thoại.",
  continued: "Đã mở hội thoại mới tiếp nối.",
} as const;

export const CHAT_TAKE_OVER_LABELS = { done: "Bạn đã tiếp quản hội thoại." } as const;

/** D4 `InternalRequest` status; tone keys of the status-map. */
export const CHAT_INTERNAL_REQUEST_STATUSES = ["OPEN", "ANSWERED", "WITHDRAWN"] as const;
export type ChatInternalRequestStatus = (typeof CHAT_INTERNAL_REQUEST_STATUSES)[number];
export const CHAT_INTERNAL_REQUEST_STATUS_LABELS = {
  OPEN: "Đang chờ trả lời",
  ANSWERED: "Đã trả lời",
  WITHDRAWN: "Đã rút",
} as const satisfies Record<ChatInternalRequestStatus, string>;
export const CHAT_INTERNAL_REQUEST_TONE_KEY = {
  OPEN: "Waiting on Internal",
  ANSWERED: "Completed",
  WITHDRAWN: "Closed",
} as const satisfies Record<ChatInternalRequestStatus, string>;
/** `ALL` = asked of me + asked by me (the first tab, WF02); the list is always the question changed last first. */
export const CHAT_INTERNAL_REQUEST_SIDES = ["ALL", "ASSIGNED", "ASKED"] as const;
export type ChatInternalRequestSide = (typeof CHAT_INTERNAL_REQUEST_SIDES)[number];

/** D4 pages `/admin/chat/requests` (list) and `/admin/chat/requests/{id}` (the question only). */
export const CHAT_INTERNAL_REQUEST_LABELS = {
  listTitle: "Câu hỏi nội bộ",
  sides: { ALL: "Tất cả", ASSIGNED: "Hỏi tôi", ASKED: "Tôi đã hỏi" },
  status: "Trạng thái",
  allStatuses: "Mọi trạng thái",
  columns: {
    customer: "Khách hàng",
    question: "Câu hỏi",
    askedBy: "Người hỏi",
    assignee: "Người được hỏi",
    askedAt: "Hỏi lúc",
    status: "Trạng thái",
  },
  caption: "Câu hỏi nội bộ của bạn",
  emptyAll: "Chưa có câu hỏi nội bộ nào",
  emptyAssigned: "Chưa ai hỏi bạn câu nào",
  emptyAsked: "Bạn chưa hỏi đồng nghiệp câu nào",
  emptyDescription: "Sẽ có khi Sale hỏi từ khung chat với khách.",
  noMatch: "Không có câu hỏi khớp bộ lọc",
  clearFilters: "Bỏ bộ lọc",
  loadError: "Không tải được câu hỏi nội bộ.",
  retry: "Thử lại",
  noPermission: "Bạn chưa có quyền xem câu hỏi nội bộ.",
  detailTitle: "Câu hỏi nội bộ",
  question: "Câu hỏi",
  askedBy: "Người hỏi",
  assignee: "Người được hỏi",
  askedAt: "Hỏi lúc",
  customer: "Khách hàng",
  document: "Chứng từ liên quan",
  answer: "Câu trả lời",
  answeredAt: (time: string) => `Trả lời lúc ${time}`,
  withdrawnAt: (time: string) => `Đã rút lúc ${time}`,
  withdrawnReasons: {
    BY_STAFF: "Người hỏi đã rút câu hỏi.",
    CONVERSATION_ENDED: "Hội thoại đã kết thúc nên câu hỏi được rút.",
  } as Readonly<Record<string, string>>,
  answerPlaceholder: "Nhập câu trả lời cho người hỏi…",
  answerSubmit: "Gửi câu trả lời",
  answerDone: "Đã gửi câu trả lời.",
  openConversation: "Mở hội thoại",
  noConversationAccess:
    "Bạn không đọc hội thoại này; câu trả lời sẽ được ghi vào đó cho người hỏi.",
  notFound: "Không tìm thấy câu hỏi nội bộ hoặc bạn không xem được câu hỏi này.",
  backToList: "Về danh sách câu hỏi",
  /** Thread bar (§4.2 `InternalRequestsBar`). */
  barTitle: "Câu hỏi nội bộ đang chờ",
  asking: (name: string, role: string | null) =>
    role ? `Đang hỏi ${name} (${role})` : `Đang hỏi ${name}`,
  /** Under a minute there is no waiting time to tell yet. */
  justAsked: "vừa hỏi",
  withdraw: "Rút",
  withdrawTitle: "Rút câu hỏi nội bộ?",
  withdrawDescription: (name: string) => `${name} sẽ được báo câu hỏi đã rút.`,
  withdrawDone: "Đã rút câu hỏi.",
} as const;

/** D11 card payload words — never a raw BE code (BO-UX-6). */
export const CHAT_CANCELLATION_CARD_LABELS = {
  statuses: {
    PENDING: "Chờ duyệt",
    APPROVED: "Đã duyệt huỷ",
    REJECTED: "Không duyệt huỷ",
    EXPIRED: "Hết hạn xử lý",
  } as Readonly<Record<string, string>>,
  requestedAt: (date: string) => `Gửi ngày ${date}`,
  decidedAt: (date: string) => `Quyết ngày ${date}`,
  retained: "Phí giữ lại",
  open: "Mở yêu cầu huỷ",
} as const;

export const CHAT_RETURN_CARD_LABELS = {
  deadline: (date: string) => `Hạn gửi hàng ${date}`,
  line: (requested: number, approved: number | null) =>
    approved == null ? `${requested} thùng` : `${approved}/${requested} thùng được duyệt`,
  refunded: "Đã hoàn",
  open: "Mở đơn",
} as const;

export const CHAT_DELIVERY_FAILURE_CARD_LABELS = {
  statuses: {
    OPEN: "Chờ Sale quyết định",
    REDELIVERY: "Sẽ giao lại",
    REDELIVERED: "Đã giao lại",
    CANCELLED: "Đã huỷ phần còn lại",
  } as Readonly<Record<string, string>>,
  shipment: (code: string) => `Chuyến ${code}`,
  openShipment: "Mở lô hàng hoàn về",
  openRedelivered: "Mở lô giao lại",
  modes: {
    ALONE: "Giao lại riêng",
    WITH_BATCH: "Đi cùng đợt giao sau",
  } as Readonly<Record<string, string>>,
  withBatch: (seq: number) => `Đi cùng đợt ${seq}`,
  fee: "Phí chuyến hỏng",
  redelivered: (code: string) => `Giao lại bằng chuyến ${code}`,
  open: "Mở giao hàng của đơn",
} as const;

export const CHAT_PRODUCTION_STAGES = [
  "ORDERED",
  "SAMPLE_PENDING",
  "PRINTING",
  "PARTLY_ARRIVED",
  "ARRIVED",
] as const;
export const CHAT_PRODUCTION_CARD_LABELS = {
  stages: {
    ORDERED: "Đã đặt in",
    SAMPLE_PENDING: "Chờ duyệt mẫu",
    PRINTING: "Đang in",
    PARTLY_ARRIVED: "Về một phần",
    ARRIVED: "Đã về đủ",
    STOPPED: "Đã dừng",
  } as Readonly<Record<string, string>>,
  batch: (seq: number, order: string) => `Đợt ${seq} · đơn ${order}`,
  cartons: (received: number, ordered: number) =>
    `${received.toLocaleString("vi-VN")}/${ordered.toLocaleString("vi-VN")} thùng đã về`,
  expected: (date: string) => `Dự kiến xong ${date}`,
  progress: "Tiến độ in",
  open: "Mở đơn",
} as const;

/** `SAMPLE_APPROVAL`: the round and the customer's answer per SKU (D137). */
export const CHAT_SAMPLE_CARD_LABELS = {
  round: (roundNo: number, code: string | null) =>
    `Mẫu in vòng ${roundNo}${code ? ` · ${code}` : ""}`,
  skus: "SKU của vòng mẫu",
  answers: {
    APPROVED: "Đã duyệt",
    REPRINT_REQUESTED: "Yêu cầu in lại",
  } as Readonly<Record<string, string>>,
  waiting: "Chờ khách trả lời",
  note: (note: string) => `Ghi chú: ${note}`,
  open: "Mở đơn",
} as const;

/**
 * Staff opening a conversation (BE `StaffChatService.open`): the customer already had one open, someone else answers it,
 * so the message typed was NOT posted (`messageNotSent = NOT_ASSIGNEE`) — the screen says so and what to do instead.
 */
export const CHAT_OPEN_LABELS = {
  notSentTitle: "Tin nhắn chưa được gửi",
  notSentNotAssignee: (assignee: string | null) =>
    `Khách đã có hội thoại đang mở${assignee ? ` do ${assignee} phụ trách` : " do người khác phụ trách"}, nên tin bạn nhập chưa gửi cho khách. Đã mở hội thoại đó: nhờ người phụ trách trả lời, hỏi nội bộ, hoặc tiếp quản nếu bạn là giám sát.`,
  notSentOther:
    "Tin bạn nhập chưa gửi cho khách. Đã mở hội thoại sẵn có: gửi lại từ khung soạn tin nếu bạn được trả lời.",
} as const;

/** §3.5: the eight new error codes (BE messages are Vietnamese already; these are the fallbacks). */
export const CHAT_MESSAGE_BY_CODE = {
  CHAT_TOO_MANY_OPEN_CONVERSATIONS:
    "Khách đang có đủ số cuộc trò chuyện chưa xong; hãy tiếp tục một trong số đó.",
  CHAT_MERGE_NOT_ALLOWED: "Không gộp được hai hội thoại này.",
  CHAT_INTERNAL_REQUEST_NOT_FOUND: "Không tìm thấy câu hỏi nội bộ.",
  CHAT_INTERNAL_REQUEST_CLOSED: "Câu hỏi nội bộ này đã được trả lời hoặc đã rút.",
  CHAT_INTERNAL_REQUEST_REQUIRED:
    "Hãy gửi câu hỏi cho một người cụ thể trước khi chuyển sang «Chờ bộ phận khác».",
  CHAT_CONSULTEE_NOT_AVAILABLE: "Người này không nhận câu hỏi nội bộ.",
  CHAT_ESCALATION_TARGET_INVALID: "Chỉ chuyển được cho người giám sát chat đang hoạt động.",
  CHAT_SNOOZE_NOT_ALLOWED: "Chỉ Sale đang giữ hội thoại còn mở mới hẹn nhắc được.",
} as const;

/** Bell entries of the chat (D10): a short tag beside the severity. */
export const CHAT_NOTIFICATION_CATEGORY_LABELS: Readonly<Record<string, string>> = {
  CHAT: "Chat",
  CHAT_SLA: "Chat · quá hạn",
};
