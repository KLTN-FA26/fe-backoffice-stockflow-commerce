"use client";

import { PICK_LINE_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { takenLines } from "@/features/fulfillment/pick-line-selectors";
import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";
import { CodeText } from "@/components/shared/CodeText";
import { CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusDot } from "@/components/shared/StatusDot";

import { Section } from "../primitives";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PickLine } from "@/features/fulfillment/types";

const L = PICK_LINE_LABELS;

const COLUMNS: ColumnDef<PickLine>[] = [
  {
    key: "lpn",
    header: L.column.lpn,
    className: "min-w-44",
    cell: (line) => <span className={CELL.ref}>{line.lpn ?? "—"}</span>,
  },
  {
    key: "location",
    header: L.column.location,
    className: "min-w-32",
    cell: (line) => <span className={CELL.ref}>{line.locationCode}</span>,
  },
  {
    key: "sku",
    header: L.column.skuLot,
    className: "min-w-48",
    cell: (line) => (
      <span className="flex flex-col">
        <span className={CELL.sku}>{line.sku}</span>
        {line.lotNumber && (
          <span className="text-ink-tertiary text-xs">
            <CodeText>{L.lot(line.lotNumber)}</CodeText>
          </span>
        )}
      </span>
    ),
  },
  {
    key: "status",
    header: L.column.status,
    cell: (line) => <StatusDot domain="pick" status={line.status} size="sm" />,
  },
  {
    key: "pickedAt",
    header: L.taken.pickedAt,
    className: "min-w-36",
    cell: (line) => (
      <span className={CELL.date}>{line.pickedAt ? formatDateTime(line.pickedAt) : "—"}</span>
    ),
  },
];

/** Dưới lộ trình khi đang đi lượt: các thùng của nhiệm vụ đã lấy, mới nhất trước (bảng tự có khung → mục `bare`). */
export function TakenCartonsSection({ lines }: { lines: readonly PickLine[] }) {
  const rows = takenLines(lines);
  return (
    <Section bare title={`${L.taken.title} · ${L.taken.count(rows.length)}`}>
      <DataTable
        columns={COLUMNS}
        data={rows}
        rowKey={(line) => line.lineId}
        label={L.taken.title}
        emptyState={<EmptyState className={IN_TABLE_EMPTY_CLASS} title={L.taken.empty} />}
      />
    </Section>
  );
}
