"use client";

import { PencilLine, Trash2 } from "lucide-react";

import { formatDate } from "@/lib/format/date";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";
import { CELL } from "@/components/shared/column-helpers";

import { allowedActions } from "../lifecycle";
import { formatRate } from "../selectors";

import { TAX_RATE_COPY as C, taxClassLabel } from "./copy";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { TaxRatePeriod, TaxRatePeriodState } from "../types";

/** Tone của StatusDot theo trạng thái kỳ (nhãn riêng của màn). */
const STATUS_TONE: Record<TaxRatePeriodState, string> = {
  PAST: "Expired",
  CURRENT: "Active",
  UPCOMING: "Queued",
};

export interface TaxRateRowActions {
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: (period: TaxRatePeriod) => void;
  onDelete: (period: TaxRatePeriod) => void;
}

/** Cột bảng kỳ thuế suất; Sửa / Xoá trong menu "⋯" chỉ ở kỳ sắp tới (`lifecycle.ts`) và theo quyền — BE kiểm lại. */
export function taxRateColumns(actions: TaxRateRowActions): ColumnDef<TaxRatePeriod>[] {
  const list: ColumnDef<TaxRatePeriod>[] = [
    {
      key: "taxClass",
      header: C.col.taxClass,
      cell: (p) => <span className={CELL.name}>{taxClassLabel(p.taxClass)}</span>,
    },
    {
      key: "state",
      header: C.col.state,
      cell: (p) => (
        <StatusDot domain="invoice" status={STATUS_TONE[p.state]} label={C.state[p.state]} />
      ),
    },
    {
      key: "rate",
      header: C.col.rate,
      align: "right",
      cell: (p) => <span className={CELL.number}>{formatRate(p.rate)}</span>,
    },
    {
      key: "validFrom",
      header: C.col.from,
      cell: (p) => <span className={CELL.date}>{formatDate(p.validFrom)}</span>,
    },
    {
      key: "validTo",
      header: C.col.to,
      cell: (p) => <span className={CELL.date}>{formatDate(p.validTo)}</span>,
    },
    {
      key: "note",
      header: C.col.note,
      cell: (p) => (
        <span
          // Two lines, then the tooltip: a long legal note is never just an ellipsis
          className={`${CELL.text} line-clamp-2 block max-w-md whitespace-normal`}
          title={p.note ?? ""}
        >
          {p.note ?? "—"}
        </span>
      ),
    },
  ];
  if (!actions.canUpdate && !actions.canDelete) return list;
  list.push(
    rowActionsColumn<TaxRatePeriod>((p) => {
      const allowed = allowedActions(p.state, {
        update: actions.canUpdate,
        delete: actions.canDelete,
      });
      const menu: RowAction[] = [];
      if (allowed.includes("edit"))
        menu.push({ label: C.edit, icon: PencilLine, onSelect: () => actions.onEdit(p) });
      if (allowed.includes("delete"))
        menu.push({
          label: C.delete,
          icon: Trash2,
          onSelect: () => actions.onDelete(p),
          danger: true,
        });
      return {
        label: C.rowActions(taxClassLabel(p.taxClass), formatDate(p.validFrom)),
        actions: menu,
      };
    }),
  );
  return list;
}
