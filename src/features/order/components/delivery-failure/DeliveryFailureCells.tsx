import { DELIVERY_FAILURE_CASE_LABELS, DELIVERY_FAILURE_LABELS } from "@/constants";
import { formatMoney } from "@/lib/format";

import { decisionLastDay } from "../../delivery-failure-display";

import type { DeliveryFailureCase } from "../../delivery-failure-schemas";

const META = "text-ink-tertiary text-xs tabular-nums";

/** Hạn khách trả lời: NGÀY CUỐI (`decisionDueAt` − 1 ngày, giờ VN) + số ngày; hàng chưa về / không chờ quyết → "—". */
export function DueCell({ row }: { row: DeliveryFailureCase }) {
  const lastDay = decisionLastDay(row.decisionDueAt);
  if (!lastDay) return <span className={META}>—</span>;
  return (
    <span className="text-ink-primary text-[0.8125rem] tabular-nums">
      {DELIVERY_FAILURE_CASE_LABELS.dueValue(lastDay, row.replyDays)}
    </span>
  );
}

/** Phí giao lại: tổng gồm VAT, hoặc số chưa VAT khi BE chưa tính VAT; phí đã bỏ ghi rõ. */
export function FeeCell({ row }: { row: DeliveryFailureCase }) {
  if (row.redeliveryFeeNet === null) return <span className={META}>—</span>;
  const amount =
    row.redeliveryFeeTotal !== null
      ? formatMoney(row.redeliveryFeeTotal)
      : DELIVERY_FAILURE_LABELS.list.feeExcludingVat(formatMoney(row.redeliveryFeeNet));
  return (
    <div className="flex flex-col items-end">
      <span className="text-ink-primary font-mono text-[0.8125rem] tabular-nums">{amount}</span>
      {row.redeliveryFeeCancelledAt && (
        <span className={META}>{DELIVERY_FAILURE_LABELS.list.feeDropped}</span>
      )}
    </div>
  );
}
