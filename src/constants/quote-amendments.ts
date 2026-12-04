/**
 * Gộp vào báo giá và báo giá bổ sung (flow audit 2026-12-03 §4, §6; BE `QuoteController` `/supplements`,
 * `/merge-asks/{requestId}/absorption|decline`, `Quotes.SupplementView`, `DesignProjectQuoteRequestResponse.merge`,
 * `SupplementRules`, `SalesContract.contentMismatches`). Chỉ mã và đường dẫn — câu tiếng Việt ở
 * `labels-quote-amendment.ts`.
 */

import { WORK_QUEUE_API } from "./dashboard";

const enc = (value: string) => encodeURIComponent(value);

/** Đường dẫn API (tương đối với `/api/v1`) của báo giá và yêu cầu báo giá theo dự án. */
export const QUOTE_API_PATHS = {
  quotes: WORK_QUEUE_API.quotes,
  projectQuoteRequests: WORK_QUEUE_API.projectQuoteRequests,
  quote: (quoteId: string) => `/quotes/${enc(quoteId)}`,
  /** `POST {requestId, validUntil?}` — mở (hoặc trả lại) báo giá bổ sung của đơn lập từ báo giá gốc. */
  supplements: (baseQuoteId: string) => `/quotes/${enc(baseQuoteId)}/supplements`,
  /** `POST {version}` — gộp yêu cầu của khách vào báo giá. */
  mergeAbsorption: (quoteId: string, requestId: string) =>
    `/quotes/${enc(quoteId)}/merge-asks/${enc(requestId)}/absorption`,
  /** `POST {reason}` — từ chối yêu cầu gộp. */
  mergeDecline: (quoteId: string, requestId: string) =>
    `/quotes/${enc(quoteId)}/merge-asks/${enc(requestId)}/decline`,
} as const;

/** Vai trò một dòng của báo giá bổ sung (BE `SupplementLine.role`); dòng bị bỏ là `removals`, FE gọi REMOVE. */
export const SUPPLEMENT_LINE_ROLES = ["KEEP", "CHANGE", "ADD"] as const;
export type SupplementLineRole = (typeof SUPPLEMENT_LINE_ROLES)[number];
export type SupplementRowRole = SupplementLineRole | "REMOVE";
export const SUPPLEMENT_ROW_ROLE = {
  KEEP: "KEEP",
  CHANGE: "CHANGE",
  ADD: "ADD",
  REMOVE: "REMOVE",
} as const satisfies Record<SupplementRowRole, SupplementRowRole>;

/** `SupplementView.kind`: STANDARD = báo giá gốc (chỉ có khi đơn đã được bổ sung), SUPPLEMENT = báo giá bổ sung. */
export const QUOTE_KINDS = ["STANDARD", "SUPPLEMENT"] as const;
export type QuoteKind = (typeof QUOTE_KINDS)[number];

/** Trạng thái yêu cầu gộp (BE `DesignProjectQuoteRequestResponse.Merge.state`). */
export const QUOTE_MERGE_STATES = ["PENDING", "ABSORBED", "DECLINED", "WITHDRAWN"] as const;
export type QuoteMergeState = (typeof QUOTE_MERGE_STATES)[number];
export const QUOTE_MERGE_STATE = {
  PENDING: "PENDING",
  ABSORBED: "ABSORBED",
  DECLINED: "DECLINED",
  WITHDRAWN: "WITHDRAWN",
} as const satisfies Record<QuoteMergeState, QuoteMergeState>;

/** Dòng gộp đè hay cộng vào dòng cùng SKU đã có trên báo giá (BE `PendingMergeLine.onExisting`). */
export const QUOTE_MERGE_ON_EXISTING = ["REPLACE", "ADD"] as const;
export type QuoteMergeOnExisting = (typeof QUOTE_MERGE_ON_EXISTING)[number];

/** BE `MergeDecline.reason` `@Size(max = 500)`. */
export const QUOTE_MERGE_DECLINE_REASON_MAX = 500;

/** Báo giá còn sống (chưa thành đơn / huỷ / hết hạn): một báo giá bổ sung như vậy chặn gửi và ký hợp đồng. */
export const QUOTE_LIVE_STATUSES = ["DRAFT", "SENT", "CHANGES_REQUESTED", "ACCEPTED"] as const;

/** Số báo giá bổ sung = số báo giá gốc + `-BSn` (BE `QuoteNumbers`). */
const SUPPLEMENT_SUFFIX = /^(.+)-BS(\d+)$/;

/** Số báo giá gốc và số thứ tự bổ sung đọc từ số báo giá; null = báo giá thường. */
export function parseSupplementNumber(
  quoteNumber: string,
): { baseNumber: string; supplementNo: number } | null {
  const match = SUPPLEMENT_SUFFIX.exec(quoteNumber);
  return match ? { baseNumber: match[1], supplementNo: Number(match[2]) } : null;
}

/** Lý do BE từ chối mở báo giá bổ sung (`QUOTE_SUPPLEMENT_NOT_ALLOWED.details.reason`). */
export const SUPPLEMENT_REFUSAL_REASONS = [
  "QUOTE_NOT_CONVERTED",
  "ORDER_NOT_DRAFT",
  "ORDER_CANCELLED",
  "CONTRACT_CUSTOMER_SIGNED",
  "CONTRACT_SIGNED",
  "ORDER_WITHOUT_SHIPPING_PLAN",
] as const;
export type SupplementRefusalReason = (typeof SUPPLEMENT_REFUSAL_REASONS)[number];

/** Lý do một dòng bổ sung bị từ chối (`QUOTE_SUPPLEMENT_LINE_INVALID`, 400 + fieldErrors). */
export const SUPPLEMENT_LINE_REASONS = [
  "USE_CHANGE",
  "CHANGE_AND_REMOVE",
  "NOT_ON_ORDER",
  "SKU_OF_OTHER_LINE",
] as const;
export type SupplementLineReason = (typeof SUPPLEMENT_LINE_REASONS)[number];

/** Hợp đồng lệch với đơn sau bổ sung (BE `SalesContract.contentMismatches`, `CONTRACT_CONTENT_STALE.details.reasons`). */
export const CONTRACT_CONTENT_MISMATCHES = ["UNSCHEDULED_LINES", "PLAN_TOTAL_MISMATCH"] as const;
export type ContractContentMismatch = (typeof CONTRACT_CONTENT_MISMATCHES)[number];

/** BE `Edit.removedOrderLineIds` `@Size(max = 50)`. */
export const SUPPLEMENT_MAX_REMOVALS = 50;
