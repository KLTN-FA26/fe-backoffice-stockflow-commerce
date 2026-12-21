"use client";

import { formatDate } from "@/lib/format/date";
import { StatusDot } from "@/components/shared/StatusDot";
import { Button } from "@/components/ui/button";

import { allowedActions } from "../lifecycle";
import { formatRate } from "../selectors";

import { TAX_RATE_COPY as C, taxClassLabel } from "./copy";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { TaxRatePeriod, TaxRatePeriodState } from "../types";

const NUM = "tabular-nums text-[0.8125rem]";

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

/** Cột bảng kỳ thuế suất; nút Sửa / Xoá chỉ ở kỳ sắp tới (`lifecycle.ts`) và theo quyền — BE kiểm lại. */
export function taxRateColumns(actions: TaxRateRowActions): ColumnDef<TaxRatePeriod>[] {
  const list: ColumnDef<TaxRatePeriod>[] = [
    {
      key: "taxClass",
      header: C.col.taxClass,
      cell: (p) => <span className="text-[0.8125rem]">{taxClassLabel(p.taxClass)}</span>,
    },
    {
      key: "rate",
      header: C.col.rate,
      align: "right",
      cell: (p) => <span className={`${NUM} font-medium`}>{formatRate(p.rate)}</span>,
    },
    {
      key: "validFrom",
      header: C.col.from,
      cell: (p) => <span className={NUM}>{formatDate(p.validFrom)}</span>,
    },
    {
      key: "validTo",
      header: C.col.to,
      cell: (p) => <span className={NUM}>{formatDate(p.validTo)}</span>,
    },
    {
      key: "note",
      header: C.col.note,
      cell: (p) => (
        <span
          // Two lines, then the tooltip: a long legal note is never just an ellipsis
          className="text-ink-secondary line-clamp-2 block max-w-md text-[0.8125rem] whitespace-normal"
          title={p.note ?? ""}
        >
          {p.note ?? "—"}
        </span>
      ),
    },
    {
      key: "state",
      header: C.col.state,
      cell: (p) => (
        <StatusDot domain="invoice" status={STATUS_TONE[p.state]} label={C.state[p.state]} />
      ),
    },
  ];
  if (!actions.canUpdate && !actions.canDelete) return list;
  list.push({
    key: "actions",
    header: C.col.actions,
    align: "right",
    cell: (p) => {
      const allowed = allowedActions(p.state, {
        update: actions.canUpdate,
        delete: actions.canDelete,
      });
      if (allowed.length === 0) return null;
      return (
        <div className="flex justify-end gap-1">
          {allowed.includes("edit") && (
            <Button type="button" size="sm" variant="outline" onClick={() => actions.onEdit(p)}>
              {C.edit}
            </Button>
          )}
          {allowed.includes("delete") && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-danger"
              onClick={() => actions.onDelete(p)}
            >
              {C.delete}
            </Button>
          )}
        </div>
      );
    },
  });
  return list;
}
