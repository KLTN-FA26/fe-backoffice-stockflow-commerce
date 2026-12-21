/**
 * Loại thông báo theo dõi báo giá (HOP-DONG-API-A §2) — thuần, đọc từ `dedupeKey`, không dò chữ trong tiêu đề.
 * `quote-unanswered-again:` phải xét trước `quote-unanswered:` (cùng tiền tố).
 */
import type { Notification } from "./types";

export type QuoteFollowUpKind = "expiring" | "expired" | "unanswered" | "unansweredAgain";

const BY_KEY: readonly [RegExp, QuoteFollowUpKind][] = [
  [/^quote:[^:]+:expiring:r\d+$/, "expiring"],
  [/^quote:[^:]+:expired:r\d+$/, "expired"],
  [/^quote-unanswered-again:[^:]+:r\d+$/, "unansweredAgain"],
  [/^quote-unanswered:[^:]+:r\d+$/, "unanswered"],
];

export function quoteFollowUpKind(item: Pick<Notification, "dedupeKey">): QuoteFollowUpKind | null {
  const key = item.dedupeKey ?? "";
  for (const [pattern, kind] of BY_KEY) if (pattern.test(key)) return kind;
  return null;
}

/**
 * Nhóm hiện khi không biết loại riêng: việc của Sale mà nguồn là một báo giá (nhắc chưa trả lời, báo giá bổ sung chặn
 * ký…) là việc trên báo giá, không phải trên đơn.
 */
export const isQuoteFollowUp = (item: Pick<Notification, "category" | "sourceType">): boolean =>
  item.category === "SALES_FOLLOW_UP" && item.sourceType === "QUOTE";
