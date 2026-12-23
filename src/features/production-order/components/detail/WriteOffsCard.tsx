"use client";

import { useState } from "react";
import { FilePlus2 } from "lucide-react";

import { PRODUCTION_LABELS, PRODUCTION_ORDER_PERMISSIONS } from "@/constants";
import { useCan } from "@/lib/auth";
import { formatDateTime } from "@/lib/format/date";

import { CELL, EMPTY_CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { Button } from "@/components/ui/button";

import { ReplacementDialog } from "./ReplacementDialog";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ProductionOrder } from "@/features/production-order/types";
import type { WriteOff } from "@/features/production-order/workshop-choice-schemas";

const L = PRODUCTION_LABELS.writeOff;

const COLUMNS: ColumnDef<WriteOff>[] = [
  { key: "lpn", header: L.column.lpn, cell: (row) => <span className={CELL.sku}>{row.lpn}</span> },
  { key: "sku", header: L.column.sku, cell: (row) => <span className={CELL.ref}>{row.sku}</span> },
  {
    key: "number",
    header: L.column.number,
    cell: (row) => <span className={CELL.ref}>{row.adjustmentNumber}</span>,
  },
  {
    key: "postedAt",
    header: L.column.postedAt,
    cell: (row) => <span className={CELL.date}>{formatDateTime(row.postedAt)}</span>,
  },
  {
    key: "madeUpBy",
    header: L.column.madeUpBy,
    cell: (row) => <span className={CELL.ref}>{row.madeUpBy ?? EMPTY_CELL}</span>,
  },
];

/**
 * Thùng đã ghi hỏng của đơn (docs 17 §4.13 bước 52): chọn thùng chưa có đơn bù rồi lập đơn bù. Mỗi thùng bù một lần
 * (BR-31). Lập cần `production-orders:CREATE` — UI-only, Backend phải re-check.
 */
export function WriteOffsCard({ order, rows }: { order: ProductionOrder; rows: WriteOff[] }) {
  const canDrawUp = useCan(PRODUCTION_ORDER_PERMISSIONS.create);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [drawing, setDrawing] = useState(false);
  // Danh sách tải lại (thùng vừa có đơn bù) → bỏ thùng đó khỏi phần đang chọn
  const chosen = rows.filter((row) => !row.madeUpBy && picked.has(row.adjustmentId));
  const selectable = canDrawUp && rows.some((row) => !row.madeUpBy);
  return (
    <section aria-label={L.title} className="space-y-3">
      {selectable && (
        <div className="flex items-center justify-end gap-3">
          <span className="text-ink-secondary text-xs">{L.selected(chosen.length)}</span>
          <Button
            type="button"
            size="sm"
            disabled={chosen.length === 0}
            onClick={() => setDrawing(true)}
          >
            <FilePlus2 className="size-3.5" aria-hidden />
            {L.drawUp}
          </Button>
        </div>
      )}
      <DataTable
        columns={COLUMNS}
        data={rows}
        rowKey={(row) => row.adjustmentId}
        selectable={selectable}
        selectedKeys={new Set(chosen.map((row) => row.adjustmentId))}
        onSelectionChange={setPicked}
        canSelectRow={(row) => !row.madeUpBy}
      />
      {drawing && (
        <ReplacementDialog order={order} writeOffs={chosen} onClose={() => setDrawing(false)} />
      )}
    </section>
  );
}
