import { CONTRACT_ESIGN_LABELS } from "@/constants/contract-esign";

import { formatDateTime } from "@/lib/format/date";

import type { SalesContract } from "./sales-contract-schemas";

const R = CONTRACT_ESIGN_LABELS.termsReview;

/** What came of the terms review of a contract (14 BR-28), and what was said about it; null while nobody has decided. */
export function termsReviewOutcome({
  termsReview,
  termsReviewDetail: detail,
}: Pick<SalesContract, "termsReview" | "termsReviewDetail">) {
  if (termsReview !== "APPROVED" && termsReview !== "REJECTED") return null;
  const approved = termsReview === "APPROVED";
  const at = detail?.decidedAt ? formatDateTime(detail.decidedAt) : null;
  return {
    approved,
    text: approved ? R.approved(at) : R.rejected(at),
    note: detail?.note ? { label: approved ? R.note : R.reason, text: detail.note } : null,
  };
}
