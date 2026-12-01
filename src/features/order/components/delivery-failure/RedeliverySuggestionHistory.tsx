"use client";

import { REDELIVERY_LABELS, REDELIVERY_LIMITS } from "@/constants";
import { formatMoney } from "@/lib/format";
import { formatDateTime } from "@/lib/format/date";

import { DataTable } from "@/components/shared/DataTable";

import { useRedeliveryFeeSuggestions } from "../../delivery-failure-queries";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { RedeliveryFeeSuggestion } from "../../redelivery-schemas";

const L = REDELIVERY_LABELS.suggestion;

const COLUMNS: ColumnDef<RedeliveryFeeSuggestion>[] = [
  {
    key: "computedAt",
    header: L.columns.computedAt,
    cell: (row) => <span className="tabular-nums">{formatDateTime(row.computedAt)}</span>,
    className: "min-w-32",
  },
  {
    key: "computedBy",
    header: L.columns.computedBy,
    cell: (row) => row.computedByName ?? "—",
    className: "min-w-28",
  },
  {
    key: "mode",
    header: L.columns.mode,
    cell: (row) =>
      row.mode === "OWN_TRIP"
        ? REDELIVERY_LABELS.modeOnCase.OWN_TRIP
        : REDELIVERY_LABELS.modeOnCase.WITH_NEXT_BATCH(row.travelsWithBatchSeq),
    className: "min-w-28",
  },
  {
    key: "amount",
    header: L.columns.amount,
    align: "right",
    cell: (row) => (
      <span className="font-mono tabular-nums">
        {row.amount === null ? "—" : formatMoney(row.amount, row.currency)}
      </span>
    ),
    className: "min-w-28",
  },
];

/**
 * Lịch sử gợi ý phí của ca (`GET …/redelivery-fee-suggestions`, mới nhất trước) — bảng đặt thẳng trong hộp thoại
 * (backoffice-erp-ui B14: không khung lồng khung).
 */
export function RedeliverySuggestionHistory({
  orderId,
  caseId,
}: {
  orderId: string;
  caseId: string;
}) {
  const query = useRedeliveryFeeSuggestions(orderId, caseId, true);
  return (
    <div className="space-y-1.5">
      <p className="text-ink-secondary text-xs font-medium">{L.historyTitle}</p>
      {query.isError ? (
        <p className="text-ink-tertiary text-xs">{L.historyFailed}</p>
      ) : (
        <DataTable
          data={query.data ?? []}
          columns={COLUMNS}
          rowKey={(row) => row.suggestionId}
          caption={L.historyTitle}
          pageSize={REDELIVERY_LIMITS.suggestionHistoryPageSize}
          emptyState={<p className="text-ink-tertiary py-3 text-xs">{L.historyEmpty}</p>}
        />
      )}
    </div>
  );
}
