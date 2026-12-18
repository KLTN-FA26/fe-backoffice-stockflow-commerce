/**
 * Trợ lý AI của back office (BE module `com.stockflow.assistant`, contract `docs/assistant-work-features-fe-contract.md`
 * trên develop của repo BE). Mọi đường dẫn tương đối `/api/v1`, như các hằng `*_API` khác.
 *
 * FE-0 khai báo HẾT ở đây (đường dẫn, mã quyền, route, giới hạn, enum) để các phần sau chỉ đọc, không thêm.
 */

const BASE = "/assistant";
const enc = encodeURIComponent;

export const ASSISTANT_API = {
  // Khung chat (BE AssistantController, AssistantPanelController)
  capabilities: `${BASE}/capabilities`,
  today: `${BASE}/today`,
  conversations: `${BASE}/conversations`,
  messages: (conversationId: string) => `${BASE}/conversations/${enc(conversationId)}/messages`,
  feedback: (conversationId: string, messageId: string) =>
    `${BASE}/conversations/${enc(conversationId)}/messages/${enc(messageId)}/feedback`,
  /** Stream chỉ đi qua route BFF riêng (`ASSISTANT_STREAM`), không qua `/api/backend`. */
  streamPath: (conversationId: string) =>
    `assistant/conversations/${enc(conversationId)}/messages/stream`,
  // Việc trong màn có sẵn (contract §1–§3)
  workQueue: `${BASE}/work-queue`,
  nextSteps: (orderNumber: string) => `${BASE}/orders/${enc(orderNumber)}/next-steps`,
  replyDraft: (conversationId: string) =>
    `${BASE}/chat/conversations/${enc(conversationId)}/reply-draft`,
  chatSummary: (conversationId: string) =>
    `${BASE}/chat/conversations/${enc(conversationId)}/summary`,
  priceReview: (quoteId: string) => `${BASE}/quotes/${enc(quoteId)}/price-review`,
  matchSuggestions: (transactionId: string) =>
    `${BASE}/bank-transactions/${enc(transactionId)}/match-suggestions`,
  collections: `${BASE}/collections`,
  reminderDraft: (installmentId: string) =>
    `${BASE}/collections/${enc(installmentId)}/reminder-draft`,
  cartonInvestigation: (lpn: string) => `${BASE}/cartons/${enc(lpn)}/investigation`,
  productionFollowUps: `${BASE}/production-follow-ups`,
  producerMessageDraft: (productionOrderId: string) =>
    `${BASE}/production-follow-ups/${enc(productionOrderId)}/message-draft`,
  // Giải thích lỗi (contract §4.1) và quản trị (§5)
  errorExplanation: (errorCode: string) => `${BASE}/error-explanations/${enc(errorCode)}`,
  markedAnswers: `${BASE}/feedback`,
  usage: `${BASE}/usage`,
} as const;

/** Route BFF riêng cho câu trả lời dạng stream (kế hoạch v2 §1b): không qua `backendProxyHandler`. */
export const ASSISTANT_STREAM = {
  base: "/api/assistant-stream",
  /** Đường dẫn duy nhất route này chấp nhận, tương đối `/api/v1`. */
  allowedPath:
    /^assistant\/conversations\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\/messages\/stream$/,
} as const;

/**
 * Mã quyền BE (`<resource>:<ACTION>`). Gate UI theo mã quyền, không theo vai trò. Backend phải re-check: mọi endpoint
 * có `@RequiresPermission` riêng (BE `Assistant*Controller`).
 */
export const ASSISTANT_PERMISSIONS = {
  // V20270120000200 / 000500: mở khung trợ lý, đọc hàng việc, giải thích lỗi
  conversationsViewPage: "assistant-conversations:VIEW_PAGE",
  conversationsRead: "assistant-conversations:READ",
  // Hỏi, chấm câu trả lời
  conversationsCreate: "assistant-conversations:CREATE",
  // V20270120001300: SYSTEM_ADMIN
  feedbackRead: "assistant-feedback:READ",
  // V20270120001300: SYSTEM_ADMIN, SALES_MANAGER
  usageRead: "assistant-usage:READ",
  // Quyền của màn có sẵn mà mỗi endpoint mượn (contract cột "Permission")
  nextSteps: "sales-orders:READ",
  priceReview: "sales-quote-price-approvals:APPROVE",
  matchSuggestions: "payment-bank-transactions:READ",
  collections: "payment-installments:READ",
  cartonInvestigation: "inventory-stock-packages:READ",
  productionFollowUps: "production-orders:READ",
  producerMessageDraft: "production-orders:UPDATE",
  chatDrafts: "chat-conversations:READ",
} as const;

/** Trang mới của trợ lý (loại Danh sách, Mode A). */
export const ASSISTANT_ROUTES = {
  collections: "/admin/payment/collections",
  productionFollowUps: "/admin/production-orders/follow-ups",
  markedAnswers: "/admin/assistant/feedback",
  usage: "/admin/assistant/usage",
} as const;

/** Giới hạn đọc từ BE — đổi ở BE thì đổi ở đây. */
export const ASSISTANT_LIMITS = {
  // contract §3.1: tối đa 5 dòng mỗi section
  workQueueItems: 5,
  // ReplyDraftRequest `@Size(max = 300)`
  instructionMax: 300,
  // AskRequest `@Size(max = 4000)`
  questionMax: 4000,
  // FeedbackRequest `@Size(max = 500)`
  feedbackCommentMax: 500,
  // contract §5.2: tối đa 92 ngày (400 VALIDATION_FAILED)
  usageMaxDays: 92,
  // contract §5.1: `size` tối đa 50
  markedAnswersPageSize: 50,
  // contract §2.1: tối đa 3 gợi ý
  matchSuggestions: 3,
  // BE AssistantController.mine: `Pages.DEFAULT_PAGE_SIZE` khi không gửi size
  conversationsPageSize: 20,
  // AssistantPanelController.today: 1 lần mỗi phút (429 RATE_LIMITED) → không gọi lại trong 60 giây
  todayStaleMs: 60_000,
  // Lỗi gần đây trong drawer: giữ vài mã mới nhất, không trùng
  recentErrors: 5,
} as const;

/* ── Enum của BE (giá trị nguyên văn DTO) ─────────────────────────────── */

export const ASSISTANT_SEVERITIES = ["INFO", "WARN", "CRITICAL"] as const;
/** Mức độ → tông của `ToneDot` (thang `--dot-*`). Không viết badge riêng. */
export const ASSISTANT_SEVERITY_TONE = {
  INFO: "info",
  WARN: "warning",
  CRITICAL: "danger",
} as const satisfies Record<(typeof ASSISTANT_SEVERITIES)[number], string>;

export const WORK_QUEUE_SECTION_KEYS = [
  "heldOrders",
  "awaitingPayment",
  "awaitingStock",
  "batchesDueToday",
  "receiptsToPutAway",
  "pendingAdjustments",
  "bankTransactionsToReview",
  "overdueInstallments",
  "creditReviewsPending",
  "quotesAwaitingPriceApproval",
  "productionOrdersLate",
  "einvoicesToIssue",
] as const;

/**
 * Giá trị enum `waitingOn` của BE (contract §1.1), không phải gate theo vai trò: BỘ PHẬN phải làm tiếp, không phải vai trò của người đăng nhập — không dùng để quyết định
 * quyền. Khai bằng khoá object (không phải chuỗi) để bộ quét `no-role-gating.test.ts` không nhầm hai giá trị trùng tên mã
 * vai trò (`ACCOUNTANT`, `SALES_MANAGER`) với gắn quyền theo vai trò.
 */
const WAITING_ON = {
  CUSTOMER: 0,
  SALES: 1,
  ACCOUNTANT: 2,
  WAREHOUSE: 3,
  PRODUCTION: 4,
  CARRIER: 5,
  SALES_MANAGER: 6,
} as const;
type WaitingOn = keyof typeof WAITING_ON;
export const WAITING_ON_VALUES = Object.keys(WAITING_ON) as [WaitingOn, ...WaitingOn[]];
export const NOT_CHECKED_VALUES = [
  "HANDOVER",
  "PRODUCTION_ORDERS",
  "STOCK_HELD",
  "INSTALLMENTS",
] as const;

export const MATCH_REASONS = [
  "CONTRACT_NUMBER_IN_CONTENT",
  "ORDER_NUMBER_IN_CONTENT",
  "INSTALLMENT_IN_CONTENT",
  "TAX_CODE_IN_CONTENT",
  "CUSTOMER_NAME_IN_CONTENT",
  "AMOUNT_EXACT",
  "AMOUNT_WITHIN_DUE",
  "AMOUNT_ABOVE_DUE",
  "OVERDUE",
  "DUE_SOON",
] as const;
/** Lý do khớp mang chấm cảnh báo (contract §2.1: −10 điểm, phiếu thu từ chối số dư vượt — 15 BR-05). */
export const MATCH_REASONS_WARNING = ["AMOUNT_ABOVE_DUE"] as const;

export const ASSISTANT_PRIORITIES = ["HIGH", "MEDIUM", "LOW"] as const;
export const ASSISTANT_PRIORITY_TONE = {
  HIGH: "danger",
  MEDIUM: "warning",
  LOW: "info",
} as const satisfies Record<(typeof ASSISTANT_PRIORITIES)[number], string>;

export const FOLLOW_UP_REASONS = ["LATE", "PRODUCER_OVERDUE", "AT_RISK", "DUE_SOON"] as const;
export const REMINDER_TONES = ["GENTLE", "FIRM"] as const;

/** BE `PriceReviewResponse.Line.flags` (`QuotePriceReview`, ADR-0021: measured by the SKU's price band, never a cost). */
export const PRICE_LINE_FLAGS = [
  "BELOW_FLOOR",
  "NO_COST",
  "BELOW_REFERENCE",
  "NO_REFERENCE",
  "BELOW_LAST_SOLD",
  "NOT_PRICED",
  "LAST_SOLD_OTHER_PACK",
] as const;
export const PRICE_REVIEW_FLAGS = [
  "LINES_BELOW_FLOOR",
  "LINES_WITHOUT_COST",
  "LINES_BELOW_REFERENCE",
  "LINES_WITHOUT_REFERENCE",
  "LINES_BELOW_LAST_SOLD",
  "CREDIT_OVERDUE",
] as const;
/** The reference a line's delta is measured against: the band's suggested price, else the last price sold. */
export const PRICE_REFERENCES = ["SUGGESTED_PRICE", "LAST_SOLD"] as const;
/** Which band the lines are read against: today's for a draft, the one frozen at sending otherwise (D1). */
export const PRICE_BAND_AS_OF = ["TODAY", "AS_SENT"] as const;

export const CARTON_WHERE_TO_LOOK = [
  "LAST_RECORDED",
  "PUTAWAY_TARGET",
  "STAGING_AREA",
  "QUARANTINE",
  "NEIGHBOUR_BIN",
  "RECEIVING_AREA",
] as const;
export const CARTON_TIMELINE_WITHHELD = ["BLIND_COUNT", "NO_PERMISSION"] as const;
export const CARTON_OPEN_WORK_KINDS = [
  "PICK_LINE",
  "CARTON_CHECK",
  "PUTAWAY_TASK",
  "COUNT_LINE",
  "ADJUSTMENT",
  "RETURN_RECEIPT",
] as const;

export const DRAFT_SOURCE_KINDS = [
  "ORDER",
  "CONTRACT",
  "INSTALLMENT",
  "BANK_TRANSACTION",
  "QUOTE",
  "CARTON",
  "PRODUCTION_ORDER",
  "CHAT",
  "RULE",
] as const;

export const ANSWER_VERDICTS = ["UP", "DOWN"] as const;
export const TOOL_OUTCOMES = ["OK", "DENIED", "NOT_FOUND", "INVALID", "FAILED"] as const;
export const TRANSCRIPT_ROLES = ["USER", "ASSISTANT"] as const;

/** Event của stream (BE AssistantController.askStreaming): `tool`, `answer`, `error`. */
export const ASSISTANT_STREAM_EVENTS = { tool: "tool", answer: "answer", error: "error" } as const;

/** Mã lỗi thật của BE (kế hoạch v2 §3, bảng "Lỗi"). */
export const ASSISTANT_ERROR_CODES = {
  unavailable: "ASSISTANT_UNAVAILABLE",
  disabled: "ASSISTANT_DISABLED",
  misconfigured: "ASSISTANT_MISCONFIGURED",
  busy: "ASSISTANT_BUSY",
  dailyLimit: "ASSISTANT_DAILY_LIMIT",
  quotaExhausted: "ASSISTANT_QUOTA_EXHAUSTED",
  rateLimited: "RATE_LIMITED",
  installmentNotDueSoon: "INSTALLMENT_NOT_DUE_SOON",
  installmentNotPayable: "INSTALLMENT_NOT_PAYABLE",
  outOfDataScope: "OUT_OF_DATA_SCOPE",
  stockPackageNotFound: "STOCK_PACKAGE_NOT_FOUND",
  warehouseNotFound: "WAREHOUSE_NOT_FOUND",
} as const;

/** Khoá localStorage (`usePageConfig`) cho sở thích cột của trang trợ lý. */
export const ASSISTANT_STORAGE_KEYS = {
  collectionsConfig: "stockflow:admin:payment:collections:config",
  followUpsConfig: "stockflow:admin:production-orders:follow-ups:config",
  markedAnswersConfig: "stockflow:admin:assistant:feedback:config",
  usageConfig: "stockflow:admin:assistant:usage:config",
} as const;

/** Gốc query key của trợ lý (chi tiết ở `features/assistant/queries.ts`). */
export const ASSISTANT_QUERY_ROOT = "assistant" as const;
