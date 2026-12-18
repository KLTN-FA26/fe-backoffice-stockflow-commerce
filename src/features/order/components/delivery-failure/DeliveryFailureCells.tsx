import {
  DELIVERY_FAILURE_CASE_LABELS,
  DELIVERY_FAILURE_LABELS,
  FAILURE_CASE_LABELS,
  REDELIVERY_LABELS,
} from "@/constants";
import { formatMoney } from "@/lib/format";
import { formatDate, formatDateTime } from "@/lib/format/date";

import { decisionLastDay } from "../../delivery-failure-display";
import { activeDecision } from "../../failure-case-lifecycle";

import type { DeliveryFailureCase } from "../../delivery-failure-schemas";

const META = "text-ink-tertiary text-xs tabular-nums";
const MONO = "text-ink-primary font-[family-name:var(--font-mono)] text-[0.8125rem]";
const TEXT = "text-ink-primary text-[0.8125rem]";

/** Shipment giao thất bại (ca P7), hoặc phiếu nhận hàng hoàn của ca cũ. */
export function ShipmentCell({ row }: { row: DeliveryFailureCase }) {
  const code = row.legacy ? row.receiptNumber : row.shipmentCode;
  return <span className={MONO}>{code ?? "—"}</span>;
}

/** Ca P7: ngày giao thất bại lần đầu (GT-4); ca cũ: lúc bên vận chuyển báo hoàn. */
export function FirstFailedCell({ row }: { row: DeliveryFailureCase }) {
  if (!row.legacy && row.firstFailedOn) {
    return <span className={META}>{formatDate(row.firstFailedOn)}</span>;
  }
  return <span className={META}>{row.openedAt ? formatDateTime(row.openedAt) : "—"}</span>;
}

/** Hạn khách trả lời: ca P7 `replyDueOn` (không reset — GT-4); ca cũ NGÀY CUỐI (`decisionDueAt` − 1 ngày) + số ngày. */
export function DueCell({ row }: { row: DeliveryFailureCase }) {
  if (!row.legacy) {
    if (!row.replyDueOn) return <span className={META}>—</span>;
    return (
      <span
        className={`${row.overdue ? "text-danger" : "text-ink-primary"} text-[0.8125rem] tabular-nums`}
      >
        {formatDate(row.replyDueOn)}
      </span>
    );
  }
  const lastDay = decisionLastDay(row.decisionDueAt);
  if (!lastDay) return <span className={META}>—</span>;
  return (
    <span className={`${TEXT} tabular-nums`}>
      {DELIVERY_FAILURE_CASE_LABELS.dueValue(lastDay, row.replyDays)}
    </span>
  );
}

/** Quyết định đang hiệu lực (P7) / cách giao lại (ca cũ). */
export function DecisionCell({ row }: { row: DeliveryFailureCase }) {
  if (!row.legacy) {
    const active = activeDecision(row.decisions);
    if (!active || active.decision === "UNKNOWN") return <span className={META}>—</span>;
    const label = FAILURE_CASE_LABELS.decisions[active.decision];
    return (
      <span className={TEXT}>
        {active.decision === "REDELIVER_WITH_NEXT_BATCH"
          ? FAILURE_CASE_LABELS.decisionWith(label, active.travelsWithBatchSeq)
          : label}
      </span>
    );
  }
  if (row.redeliveryMode === null) return <span className={META}>—</span>;
  return (
    <span className={TEXT}>
      {row.redeliveryMode === "OWN_TRIP"
        ? REDELIVERY_LABELS.modeOnCase.OWN_TRIP
        : REDELIVERY_LABELS.modeOnCase.WITH_NEXT_BATCH(row.travelsWithBatchSeq)}
    </span>
  );
}

/** Nhóm lỗi Sale ghi (P7, GT-1). Ca cũ: không có nhóm lỗi. */
export function FaultGroupCell({ row }: { row: DeliveryFailureCase }) {
  if (!row.faultGroup) return <span className={META}>—</span>;
  return <span className={TEXT}>{FAILURE_CASE_LABELS.faultGroups[row.faultGroup]}</span>;
}

/** Phí giao lại: ca P7 — phí của quyết định đang hiệu lực (chưa thuế); ca cũ — tổng gồm VAT, phí đã bỏ ghi rõ. */
export function FeeCell({ row }: { row: DeliveryFailureCase }) {
  if (!row.legacy) {
    const active = activeDecision(row.decisions);
    // HOP-DONG-API-L6 §D: quyết định có phí mà Kế toán chưa nhập
    if (active?.feePending) {
      return <span className={TEXT}>{FAILURE_CASE_LABELS.history.feePending}</span>;
    }
    const fee = active?.redeliveryFee ?? null;
    if (fee === null) return <span className={META}>—</span>;
    return (
      <span className="text-ink-primary font-mono text-[0.8125rem] tabular-nums">
        {DELIVERY_FAILURE_LABELS.list.feeExcludingVat(formatMoney(fee))}
      </span>
    );
  }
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
