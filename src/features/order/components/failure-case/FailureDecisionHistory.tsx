import Link from "next/link";

import { FAILURE_CASE_LABELS, FEE_BEARER_LABELS } from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";
import { formatMoney } from "@/lib/format";
import { formatDateTime } from "@/lib/format/date";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth";
import type { FailureDecisionEntry } from "../../failure-case-schemas";

const H = FAILURE_CASE_LABELS.history;
const META = "text-ink-tertiary text-xs tabular-nums";

function decisionLabel(entry: FailureDecisionEntry): string {
  if (entry.decision === "UNKNOWN") return FAILURE_CASE_LABELS.statuses.UNKNOWN;
  const label = FAILURE_CASE_LABELS.decisions[entry.decision];
  return entry.decision === "REDELIVER_WITH_NEXT_BATCH"
    ? FAILURE_CASE_LABELS.decisionWith(label, entry.travelsWithBatchSeq)
    : label;
}

function Entry({
  entry,
  currency,
  can,
  action,
}: {
  entry: FailureDecisionEntry;
  currency: string;
  can: (code: PermissionCode) => boolean;
  action: ReactNode;
}) {
  const money = (amount: number) => formatMoney(amount, currency);
  const withdrawn = entry.withdrawnAt !== null;
  return (
    <li className="space-y-0.5 py-2 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className={META}>{H.seq(entry.seq)}</span>
        <span
          className={withdrawn ? "text-ink-tertiary line-through" : "text-ink-primary font-medium"}
        >
          {decisionLabel(entry)}
        </span>
        {entry.faultGroup && (
          <span className="text-ink-secondary text-xs">
            {FAILURE_CASE_LABELS.faultGroups[entry.faultGroup]}
          </span>
        )}
        <span className={META}>
          {formatDateTime(entry.decidedAt)}
          {entry.decidedByName && ` · ${H.decidedBy(entry.decidedByName, entry.onBehalf)}`}
        </span>
        {action && <span className="ml-auto">{action}</span>}
      </div>
      {entry.basisNote && <p className="text-ink-secondary text-xs">{entry.basisNote}</p>}
      {entry.feePending && (
        <p className="text-xs">
          <span className="text-ink-secondary">{H.feeLabel}: </span>
          <span className="text-warning-ink">{H.feePending}</span>
        </p>
      )}
      {!entry.feePending && entry.redeliveryFee !== null && (
        <p className="text-xs">
          <span className="text-ink-secondary">{H.feeLabel}: </span>
          <span className="text-ink-primary font-mono tabular-nums">
            {H.fee(
              money(entry.redeliveryFee),
              entry.redeliveryFeeTax === null ? null : money(entry.redeliveryFeeTax),
            )}
          </span>
          {entry.feeInstallmentId && can(PAYMENT_INSTALLMENT_PERMISSIONS.read) && (
            <Link
              href={PAYMENT_ROUTES.installments.detail(entry.feeInstallmentId)}
              className="text-accent-text ml-2 underline-offset-2 hover:underline"
            >
              {H.feeInstallment}
            </Link>
          )}
        </p>
      )}
      {entry.terminationBasis && (
        <p className="text-ink-secondary text-xs">
          {FAILURE_CASE_LABELS.terminationBases[entry.terminationBasis]}
          {entry.cancellationFee !== null &&
            entry.cancellationFee > 0 &&
            ` · ${FAILURE_CASE_LABELS.dialog.cancellationFee}: ${money(entry.cancellationFee)}${
              entry.cancellationFeeBearer
                ? ` (${FEE_BEARER_LABELS.options[entry.cancellationFeeBearer]})`
                : ""
            }`}
        </p>
      )}
      {entry.redeliveryShipmentCode && (
        <p className={META}>{H.redeliveryShipment(entry.redeliveryShipmentCode)}</p>
      )}
      {entry.withdrawnAt && (
        <p className="text-ink-secondary text-xs">
          {H.withdrawn(formatDateTime(entry.withdrawnAt))}
          {entry.withdrawnReason && ` · ${H.withdrawnReason}: ${entry.withdrawnReason}`}
        </p>
      )}
    </li>
  );
}

/**
 * Lịch sử quyết định của ca (GT-30: nhiều quyết định trên một ca — ca quay lại sau giao lại thất bại; phí mỗi lần là một
 * khoản riêng). Quyết định đã rút gạch ngang kèm lý do. `actionFor` gắn nút (rút) vào đúng dòng đang hiệu lực.
 */
export function FailureDecisionHistory({
  decisions,
  currency,
  can,
  actionFor,
}: {
  decisions: readonly FailureDecisionEntry[];
  currency: string;
  can: (code: PermissionCode) => boolean;
  actionFor: (entry: FailureDecisionEntry) => ReactNode;
}) {
  if (decisions.length === 0) return null;
  return (
    <section aria-label={H.title} className="border-border-default border-t pt-2">
      <h3 className="text-ink-secondary mb-1 text-xs font-medium">{H.title}</h3>
      <ul className="divide-y divide-[var(--table-line)] text-[0.8125rem]">
        {decisions.map((entry) => (
          <Entry
            key={entry.decisionId}
            entry={entry}
            currency={currency}
            can={can}
            action={actionFor(entry)}
          />
        ))}
      </ul>
    </section>
  );
}
