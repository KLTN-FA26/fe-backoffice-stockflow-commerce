"use client";

import {
  BANK_TRANSACTION_LABELS,
  BANK_TRANSACTION_STATUS_BY_API,
} from "@/constants/bank-transaction";
import { StatusDot } from "@/components/shared/StatusDot";
import { StatusTag } from "@/components/shared/StatusTag";

import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";
import type { BankTransactionDirection } from "@/constants/bank-transaction";
import type { BankTransactionStatus } from "../types";

const L = BANK_TRANSACTION_LABELS;

/** Tông của nhãn trạng thái tiền ra (cùng nghĩa với chấm của tiền vào). */
const OUT_TONE = {
  RECEIVED: "neutral",
  APPLIED: "positive",
  NEEDS_REVIEW: "warning",
  IGNORED: "neutral",
  UNKNOWN: "neutral",
} as const satisfies Record<BankTransactionStatus, "neutral" | "positive" | "warning">;

export const MONO = "font-[family-name:var(--font-mono)] tabular-nums";

export const BANK_TRANSACTION_COPY: LoadErrorCopy = {
  pageTitle: L.pageTitle,
  notFoundTitle: L.notFoundTitle,
  notFoundDescription: L.notFoundDescription,
  forbiddenDescription: L.forbiddenDescription,
  noReadDescription: L.noReadDescription,
};

/**
 * Chấm trạng thái. Tiền ra không lập phiếu thu: "đã khớp" nghĩa là khớp với ghi nhận hoàn tiền, nên đọc theo
 * `BANK_TRANSACTION_LABELS.direction.outStatus` (chấm giữ nguyên tông).
 */
export function BankTransactionStatusDot({
  status,
  direction = "IN",
}: {
  status: BankTransactionStatus;
  direction?: BankTransactionDirection;
}) {
  const dot = (
    <StatusDot domain="payment" status={BANK_TRANSACTION_STATUS_BY_API[status]} size="sm" />
  );
  if (direction === "IN") return dot;
  return <StatusTag tone={OUT_TONE[status]}>{L.direction.outStatus[status]}</StatusTag>;
}

/** Nhãn "Khớp số tiền": đợt còn phải thu đúng bằng số tiền giao dịch. Chữ ink, tông ở chấm (BO-UX-1). */
export function AmountMatchTag() {
  return (
    <span className="border-border-default bg-bg-subtle text-ink-secondary ml-2 inline-flex items-center gap-1 rounded-(--r-sm) border px-1.5 py-px font-sans text-[0.6875rem] font-medium">
      <span aria-hidden="true" className="bg-dot-positive size-1.5 rounded-full" />
      {L.assign.amountMatch}
    </span>
  );
}
