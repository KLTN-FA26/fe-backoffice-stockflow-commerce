"use client";

import Link from "next/link";
import { ArrowRightLeft, SlidersHorizontal } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { SALES_OWNER_LABELS, WORKLOAD_LABELS } from "@/constants/labels-sales-owner";

import { formatDate } from "@/lib/format/date";
import { formatMoneyShort } from "@/lib/format/money";

import { CELL, EmptyCell, ToneDot } from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { compareNullable } from "../selectors";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { BoardRow } from "../selectors";

const P = SALES_OWNER_LABELS.picker;
const C = WORKLOAD_LABELS.columns;

function count(value: number | null | undefined) {
  return value == null ? <EmptyCell /> : <span className={CELL.number}>{value}</span>;
}

function numeric(
  key: keyof BoardRow & string,
  header: string,
  read: (row: BoardRow) => number | null | undefined,
): ColumnDef<BoardRow> {
  return {
    key,
    header,
    align: "right",
    sortable: true,
    compare: (a, b) => compareNullable(read(a), read(b)),
    // Small counts under long headers: the header takes two lines rather than set the width (fits 1440 px)
    wrapHeader: true,
    className: "whitespace-nowrap",
    cell: (row) => count(read(row)),
  };
}

/** Tên + tạm dừng nhận khách / đang nghỉ (ai lo thay, tới ngày nào). */
function SalesCell({ row }: { row: BoardRow }) {
  return (
    <div className="flex flex-col gap-1">
      <span className={CELL.name}>{row.name}</span>
      {row.paused && <ToneDot tone="warning" label={P.paused} />}
      {row.onLeave && (
        <span className={CELL.sub}>
          {P.onLeave}
          {row.coverName ? ` · ${P.coverBy(row.coverName)}` : ""}
          {row.coverUntil ? ` tới ${formatDate(row.coverUntil)}` : ""}
        </span>
      )}
    </div>
  );
}

/**
 * Cột bảng tải (§10.4): số khách, khách có đơn đang chạy, báo giá mở, hợp đồng chờ ký, hội thoại mở / trễ hạn, doanh số
 * 30 ngày, khách mới tháng này / sức chứa. Sắp xếp được mọi cột số (sắp trên FE — bảng tải trả cả danh sách). Only the
 * customers open a list: for the other figures no list of the back office asks the server for that same set (the contracts
 * list, for one, goes by the Sale named on the contract, the board by who looks after the customer today).
 */
export function boardColumns(actions: {
  onTransfer: (row: BoardRow) => void;
  onSettings: (row: BoardRow) => void;
  canUpdate: boolean;
  canOpenCustomers: boolean;
}): ColumnDef<BoardRow>[] {
  return [
    {
      key: "name",
      header: C.name,
      sortable: true,
      compare: (a, b) => a.name.localeCompare(b.name, "vi"),
      className: "min-w-40 whitespace-normal",
      cell: (row) => <SalesCell row={row} />,
    },
    {
      ...numeric("customers", C.customers, (r) => r.customers),
      cell: (row) =>
        actions.canOpenCustomers && row.customers ? (
          <Link
            href={ADMIN_ROUTES.customers.ofSales(row.userId)}
            aria-label={WORKLOAD_LABELS.openCustomers(row.name, row.customers)}
            className="text-accent-text font-medium tabular-nums hover:underline"
          >
            {row.customers}
          </Link>
        ) : (
          count(row.customers)
        ),
    },
    numeric("customersWithOpenOrders", C.customersWithOpenOrders, (r) => r.customersWithOpenOrders),
    numeric("openQuotes", C.openQuotes, (r) => r.openQuotes),
    numeric(
      "contractsAwaitingSignature",
      C.contractsAwaitingSignature,
      (r) => r.contractsAwaitingSignature,
    ),
    numeric("openConversations", C.openConversations, (r) => r.openConversations),
    numeric("overdueConversations", C.overdueConversations, (r) => r.overdueConversations),
    {
      key: "revenue30d",
      header: C.revenue30d,
      align: "right",
      sortable: true,
      compare: (a, b) => compareNullable(a.revenue30d, b.revenue30d),
      wrapHeader: true,
      className: "whitespace-nowrap",
      cell: (row) =>
        row.revenue30d == null ? (
          <EmptyCell />
        ) : (
          <span className={CELL.number}>{formatMoneyShort(row.revenue30d)}</span>
        ),
    },
    {
      key: "newCustomersThisMonth",
      header: C.newCustomersThisMonth,
      align: "right",
      sortable: true,
      compare: (a, b) => compareNullable(a.newCustomersThisMonth, b.newCustomersThisMonth),
      wrapHeader: true,
      className: "whitespace-nowrap",
      cell: (row) => (
        <span className={CELL.number}>
          {row.newCustomersThisMonth ?? 0}
          <span className={CELL.sub}> / {row.capacityPerMonth ?? "∞"}</span>
        </span>
      ),
    },
    rowActionsColumn<BoardRow>((row) => ({
      label: `Thao tác với ${row.name}`,
      actions: [
        {
          label: "Chuyển khách",
          icon: ArrowRightLeft,
          onSelect: () => actions.onTransfer(row),
          disabled: !actions.canUpdate,
        },
        {
          label: "Cài đặt phân công",
          icon: SlidersHorizontal,
          onSelect: () => actions.onSettings(row),
          disabled: !actions.canUpdate,
        },
      ],
    })),
  ];
}
