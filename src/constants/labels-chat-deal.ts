/**
 * Chat by deal, option A (owner decisions 2026-12-05; API contract `chat-deal-api.md`): the thread's filter row, the
 * deal tag on every message, "Trả lời" (quote-reply), the composer's "Gắn: <deal>" chip, "Gắn vào deal" (tag later)
 * and the dossier grouped by deal. Hints stay 1–3 words.
 */

/** BE pseudo-key of the "Thiết kế" topic (not a deal: no dossier, no documents). */
export const CHAT_DEAL_DESIGN_KEY = "DESIGN";

export const CHAT_DEAL_LABELS = {
  filterRow: "Lọc theo giao dịch",
  all: "Tất cả",
  design: "Thiết kế",
  deals: "Giao dịch",
  pickDeal: "Chọn giao dịch",
  count: (n: number) => `${n} tin`,
  unnamed: "Giao dịch",
  emptyFiltered: "Chưa có tin",
  reply: "Trả lời",
  replyAria: (who: string) => `Trả lời ${who}`,
  replyTo: "Trả lời",
  dropReply: "Bỏ trả lời",
  attach: "Gắn:",
  dropAttach: "Bỏ gắn",
  noteOnly: "Chỉ ghi chú",
  tag: "Gắn vào deal",
  tagged: "Đã gắn vào giao dịch.",
  /** A send refused because its deal is no longer valid: the text stays, the tag is dropped, one click resends it. */
  dealGone: "Đã bỏ gắn",
  /** A reply whose quoted message is gone (moved): the text stays, the quote is dropped, one click resends it. */
  replyGone: "Đã bỏ trả lời",
  quotedCard: (kind: string, number: string | null) => (number ? `${kind} ${number}` : kind),
  quotedDeleted: "Tin đã bị xoá",
  quotedFile: "Tệp đính kèm",
  jumpTo: "Xem tin được trả lời",
  dossier: "Hồ sơ giao dịch",
  dealCount: (n: number) => `${n} giao dịch`,
  rows: {
    request: "Yêu cầu",
    quote: "Báo giá",
    supplement: "Bổ sung",
    order: "Đơn hàng",
    contract: "Hợp đồng",
    payment: "Thanh toán",
    shipping: "Giao hàng",
    invoice: "Hoá đơn",
  },
  showCard: "Xem thẻ",
  showCardN: (n: number) => `Xem thẻ ${n}`,
  noOrder: "Chưa lên đơn",
  installments: (paid: number, total: number) => `${paid}/${total} đợt`,
  paidOf: (paid: string, total: string) => `${paid} / ${total}`,
  batch: (seq: number, total: number) => `Lô ${seq}/${total}`,
  batches: (n: number) => `${n} lô`,
  notShipped: "Chưa giao",
  filterOn: (name: string) => `Lọc ${name}`,
} as const;

/** Errors of the deal endpoints (contract §3, §4); the BE's own message is shown for anything else. */
export const CHAT_DEAL_ERROR_MESSAGES = {
  CHAT_DEAL_NOT_FOUND: "Không tìm thấy giao dịch này trong hội thoại.",
  CHAT_MESSAGE_ALREADY_TAGGED: "Tin đã được gắn giao dịch khác.",
} as const;
