"use client";

import Link from "next/link";

import { ADMIN_ROUTES, WORKSHOP_COLUMNS as C, WORKSHOP_LABELS as L } from "@/constants";
import { formatNumber } from "@/lib/format";

import { CELL, EmptyCell } from "@/components/shared/column-helpers";
import { Skeleton } from "@/components/ui/skeleton";

import type { ReactNode } from "react";
import type { WorkshopFigures, WorkshopRow } from "@/features/workshop/selectors";
import type { ColumnDef } from "@/components/shared/DataTable";

export interface ProgressColumnOptions {
  loading: boolean;
  /** Vào được trang Đơn sản xuất → số đơn là link. */
  canOpenOrders: boolean;
}

const Figure = ({ value }: { value: number }) => (
  <span className={CELL.number}>{formatNumber(value)}</span>
);

/** Các cột số thùng đang làm của xưởng (BE `/workshops/progress`); không biết số thì "—", không phải 0. */
export function progressColumns({
  loading,
  canOpenOrders,
}: ProgressColumnOptions): ColumnDef<WorkshopRow>[] {
  const column = (
    key: string,
    header: string,
    show: (figures: WorkshopFigures, row: WorkshopRow) => ReactNode,
  ): ColumnDef<WorkshopRow> => ({
    key,
    header,
    align: "right",
    wrapHeader: true,
    // Nhãn ba chữ gãy thành hai dòng, không phải ba
    headerClassName: header.split(" ").length > 2 ? "min-w-22" : undefined,
    cell: (row) => {
      if (row.figures) return show(row.figures, row);
      return loading ? <Skeleton className="ml-auto h-4 w-8" /> : <EmptyCell />;
    },
  });
  return [
    column(C.OPEN_ORDERS, L.column.openOrders, ({ openOrders }, row) =>
      canOpenOrders && openOrders > 0 ? (
        <Link
          href={ADMIN_ROUTES.productionOrders.ofWorkshop(row.id)}
          aria-label={L.openOrdersOf(formatNumber(openOrders), row.name)}
          className={`${CELL.code} tabular-nums hover:underline`}
          onClick={(event) => event.stopPropagation()}
        >
          {formatNumber(openOrders)}
        </Link>
      ) : (
        <Figure value={openOrders} />
      ),
    ),
    column(C.CARTONS, L.column.cartons, ({ cartons }) => <Figure value={cartons} />),
    column(C.AWAITING, L.column.awaiting, ({ awaiting }) => <Figure value={awaiting} />),
    column(C.DONE, L.column.done, ({ done }) => <Figure value={done} />),
    {
      ...column(C.REMAINING, L.column.remaining, ({ remaining }) => <Figure value={remaining} />),
      sortable: true,
    },
  ];
}
