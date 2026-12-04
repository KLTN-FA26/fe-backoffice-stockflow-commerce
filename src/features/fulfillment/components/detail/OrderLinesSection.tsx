"use client";

import { ListOrdered } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";
import { CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { TaskLine } from "@/features/fulfillment/types";

const { fulfillment } = UI_LABELS;
const T = fulfillment.orderLines;

const COLUMNS: ColumnDef<TaskLine & { index: number }>[] = [
  {
    key: "index",
    header: T.index,
    className: "w-12",
    cell: (row) => <span className="text-ink-tertiary tabular-nums">{row.index}</span>,
  },
  {
    key: "sku",
    header: T.sku,
    className: "min-w-40",
    cell: (row) => <span className={CELL.ref}>{row.sku}</span>,
  },
  {
    key: "quantity",
    header: T.quantity,
    align: "right",
    cell: (row) => <span className={CELL.number}>{row.quantity}</span>,
  },
  {
    key: "kind",
    header: T.kind,
    className: "min-w-48",
    cell: (row) =>
      row.printLine ? (
        <Badge variant="outline" className="rounded-[var(--r-sm)] font-normal">
          {T.printLine}
        </Badge>
      ) : (
        <span className={CELL.text}>{T.stockLine}</span>
      ),
  },
];

/**
 * Dòng hàng của nhiệm vụ — BE trả kèm `GET /fulfillment/tasks/{id}` (`lines`, SCRUM-466), không cần quyền đọc
 * đơn hàng. Chỉ để xem: SKU + SL đặt. BR-06 (docs 07 §6): dòng tuỳ chỉnh không lấy thành phẩm từ kệ.
 * Bảng đã tự có khung → mục `bare`, không lồng trong card (backoffice-erp-ui B14).
 */
export function OrderLinesSection({ lines }: { lines: readonly TaskLine[] | undefined }) {
  const rows = (lines ?? []).map((line, index) => ({ ...line, index: index + 1 }));
  return (
    <DetailSection bare title={T.title} icon={ListOrdered}>
      <p className="text-ink-secondary mb-2 text-[0.8125rem]">{T.description}</p>
      <DataTable
        stickyHeader
        columns={COLUMNS}
        data={rows}
        rowKey={(row) => row.lineId}
        caption={fulfillment.taskLinesCaption}
        emptyState={<EmptyState className={IN_TABLE_EMPTY_CLASS} title={fulfillment.noTaskLines} />}
      />
    </DetailSection>
  );
}
