/**
 * "Kế tiếp: …" — after a document waiting for a decision has been decided on its own page: the next one waiting in the
 * same queue, or that none is left. The number is said because most queues are newest change first, not most urgent first.
 */
export const NEXT_IN_QUEUE_LABELS = {
  next: (code: string) => `Kế tiếp: ${code}`,
  /** How many still wait, the next one included. */
  waiting: (count: number) => `(còn ${count})`,
  priceReviewEmpty: "Hết báo giá chờ duyệt.",
  termsEmpty: "Hết hợp đồng chờ duyệt điều khoản.",
  signingEmpty: "Hết hợp đồng chờ công ty ký.",
  costingEmpty: "Hết yêu cầu chờ giá vốn.",
  bankEmpty: "Hết giao dịch chờ xử lý.",
  scheduleEmpty: "Hết lịch thanh toán chờ duyệt.",
} as const;
