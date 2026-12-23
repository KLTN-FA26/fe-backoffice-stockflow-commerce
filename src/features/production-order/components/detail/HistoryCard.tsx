"use client";

import { PRODUCTION_LABELS, PRODUCTION_ORDER_STATUS_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";

import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";
import { CELL, EMPTY_CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";

import { productionReasonText } from "@/features/production-order/history-reason";

import { actorLabel } from "./actor-label";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ProductionOrderHistoryEntry } from "@/features/production-order/types";

const L = PRODUCTION_LABELS.detail;
const C = L.historyColumns;

/**
 * Lịch sử trạng thái (BE `history`, mới nhất trên cùng) dạng bảng trong tab (backoffice-erp-ui B12b): lúc nào, từ → tới,
 * lý do, ai (vắng = hệ thống).
 */
export function HistoryCard({
  history,
  me,
}: {
  history: readonly ProductionOrderHistoryEntry[];
  me: string | null | undefined;
}) {
  const entries = [...history].sort((a, b) => b.at.localeCompare(a.at));
  const columns: ColumnDef<ProductionOrderHistoryEntry>[] = [
    {
      key: "at",
      header: C.at,
      className: "whitespace-nowrap",
      cell: (row) => <span className={CELL.number}>{formatDateTime(row.at)}</span>,
    },
    {
      key: "change",
      header: C.change,
      cell: (row) => (
        <span className="text-ink-primary font-medium">
          {row.from ? `${PRODUCTION_ORDER_STATUS_LABELS[row.from]} → ` : ""}
          {PRODUCTION_ORDER_STATUS_LABELS[row.to]}
        </span>
      ),
    },
    {
      key: "reason",
      header: C.reason,
      cell: (row) => (
        <span className={`${CELL.text} whitespace-pre-line`}>
          {row.reason ? productionReasonText(row.reason) : EMPTY_CELL}
        </span>
      ),
    },
    {
      key: "by",
      header: C.by,
      cell: (row) => <span className={CELL.text}>{actorLabel(row.by, me, row.byName)}</span>,
    },
  ];
  return (
    <DataTable
      columns={columns}
      data={entries}
      rowKey={(row) => `${row.at}-${row.to}`}
      emptyState={<EmptyState title={L.historyEmpty} className={IN_TABLE_EMPTY_CLASS} />}
    />
  );
}
