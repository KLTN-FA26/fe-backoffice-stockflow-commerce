"use client";

import Link from "next/link";

import { ADMIN_ROUTES, CARTON_LIST_LABELS as L, PAGE_SIZE } from "@/constants";
import { stockStatusDisplay } from "@/constants/inventory";
import { formatDateTime, formatNumber } from "@/lib/format";

import { CELL, EmptyCell } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusDot } from "@/components/shared/StatusDot";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { CartonDetail } from "@/features/inventory/quarantine-types";

const D = L.detail;
type Content = NonNullable<CartonDetail["contents"]>[number];
/** BE không trả id dòng tồn — lô / trạng thái / ngày nhận có thể trùng (cùng null) nên khoá theo thứ tự. */
type ContentRow = Content & { rowId: string };
type Hold = CartonDetail["heldFor"][number];
const qty = (value: number) => <span className={CELL.number}>{formatNumber(value)}</span>;
/** EmptyState nằm trong thân bảng, bỏ khung (backoffice-erp-ui A7). */
const inTable = (title: string) => (
  <EmptyState title={title} className="rounded-none border-0 bg-transparent whitespace-normal" />
);

const CONTENT_COLUMNS: ColumnDef<ContentRow>[] = [
  {
    key: "lot",
    header: D.lot,
    cell: (c) => (c.lotNumber ? <span className={CELL.ref}>{c.lotNumber}</span> : <EmptyCell />),
  },
  {
    key: "received",
    header: L.column.receivedAt,
    cell: (c) =>
      c.receivedAt ? (
        <span className={CELL.date}>{formatDateTime(c.receivedAt)}</span>
      ) : (
        <EmptyCell />
      ),
  },
  {
    key: "status",
    header: D.stockStatus,
    cell: (c) => <StatusDot domain="stock" status={stockStatusDisplay(c.status)} />,
  },
  { key: "onHand", header: D.onHand, align: "right", cell: (c) => qty(c.onHand) },
  { key: "reserved", header: D.reserved, align: "right", cell: (c) => qty(c.reserved) },
];

const HOLD_COLUMNS: ColumnDef<Hold>[] = [
  {
    key: "order",
    header: D.order,
    cell: (h) => (
      <Link href={ADMIN_ROUTES.orders.detail(h.orderId)} className={`${CELL.code} hover:underline`}>
        {h.orderNumber ?? h.orderId}
      </Link>
    ),
  },
  { key: "qty", header: D.quantity, align: "right", cell: (h) => qty(h.quantity) },
];

/** Hàng trong thùng theo dòng tồn (lô, ngày nhận cho FIFO, trạng thái tồn) — bảng chính, hiện thẳng (B12, B14). */
export function CartonContents({ carton }: { carton: CartonDetail }) {
  const rows: ContentRow[] = (carton.contents ?? []).map((c, index) => ({
    ...c,
    rowId: String(index),
  }));
  return (
    <DetailSection title={D.contents} bare>
      <DataTable
        columns={CONTENT_COLUMNS}
        data={rows}
        rowKey={(c) => c.rowId}
        caption={D.contents}
        pageSize={PAGE_SIZE.sm}
        emptyState={inTable(D.noContents)}
      />
    </DetailSection>
  );
}

/** Đơn đang giữ hàng trong thùng — bảng trong tab (B12b). */
export function CartonHolds({ holds }: { holds: readonly Hold[] }) {
  return (
    <DataTable
      columns={HOLD_COLUMNS}
      data={[...holds]}
      rowKey={(h) => h.orderId}
      caption={D.holds}
      pageSize={PAGE_SIZE.sm}
      emptyState={inTable(D.noHolds)}
    />
  );
}
