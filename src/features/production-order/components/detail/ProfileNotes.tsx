"use client";

import { PRODUCTION_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "@/components/shared/fact-classes";

import { productionReasonText } from "@/features/production-order/history-reason";

import { actorLabel } from "./actor-label";

import type { ProductionOrder } from "@/features/production-order/types";

const L = PRODUCTION_LABELS.detail;

const when = (iso: string | null | undefined) => (iso ? formatDateTime(iso) : null);
const why = (reason: string | null | undefined) => (reason ? productionReasonText(reason) : null);

export type NoteRow = [label: string, value: string];

/**
 * Dòng chân khung hồ sơ: ghi chú khi nhận đơn, ghi chú, lý do tắt duyệt mẫu / về nháp / huỷ / đóng, và các mốc duyệt
 * của đơn trước 2026-11-20 (BR-23 chốt lại) — chỉ dòng có giá trị.
 */
export function profileNoteRows(order: ProductionOrder, me: string | null | undefined): NoteRow[] {
  const rows: [string, string | null | undefined][] = [
    [L.acceptanceNote, order.acceptanceNote],
    [L.note, order.note],
    [L.waiverReason, order.sampleApprovalRequired ? null : order.sampleWaiverReason],
    [L.returnedReason, order.status === "DRAFT" ? order.returnedReason : null],
    [L.cancellationReason, why(order.cancellationReason)],
    [L.closingReason, why(order.closingReason)],
    [L.submittedAt, when(order.submittedAt)],
    [
      L.approvedBy,
      order.approvedBy ? actorLabel(order.approvedBy, me, order.approvedByName) : null,
    ],
    [L.approvedAt, when(order.approvedAt)],
  ];
  return rows.filter((row): row is NoteRow => Boolean(row[1]));
}

export function ProfileNotes({ rows }: { rows: readonly NoteRow[] }) {
  return (
    <dl
      aria-label={L.notes}
      className="grid items-baseline gap-x-6 gap-y-2 sm:grid-cols-[12rem_1fr]"
    >
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className={FACT_LABEL_CLASS}>{label}</dt>
          <dd className={`${FACT_VALUE_CLASS} whitespace-pre-line`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
