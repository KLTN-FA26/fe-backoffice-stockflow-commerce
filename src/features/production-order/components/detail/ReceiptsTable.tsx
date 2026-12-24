"use client";

import Link from "next/link";

import { ADMIN_ROUTES, PRODUCTION_LABELS, RECEIPT_STATUS_BY_API } from "@/constants";
import { formatDateTime } from "@/lib/format/date";

import { useProductionOrderReceipts } from "@/features/production-order/queries";

import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";
import { CELL, EMPTY_CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/shared/Skeleton";
import { StatusDot } from "@/components/shared/StatusDot";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ProductionReceiptRow } from "@/features/production-order/types";

const L = PRODUCTION_LABELS.detail;
const C = L.receiptColumns;

const isApiStatus = (value: string): value is keyof typeof RECEIPT_STATUS_BY_API =>
  value in RECEIPT_STATUS_BY_API;

const time = (iso: string | null | undefined) => (
  <span className={CELL.number}>{iso ? formatDateTime(iso) : EMPTY_CELL}</span>
);

const COLUMNS: ColumnDef<ProductionReceiptRow>[] = [
  {
    key: "number",
    header: C.number,
    cell: (row) => (
      <Link href={ADMIN_ROUTES.receipts.detail(row.id)} className={CELL.code}>
        {row.number}
      </Link>
    ),
  },
  {
    key: "warehouse",
    header: C.warehouse,
    cell: (row) => <span className={CELL.text}>{row.warehouseCode ?? EMPTY_CELL}</span>,
  },
  {
    key: "cartons",
    header: C.cartons,
    align: "right",
    cell: (row) => (
      <span className={CELL.number}>
        {row.handedOverCartons > 0 ? C.countedOf(row.cartons, row.handedOverCartons) : row.cartons}
      </span>
    ),
  },
  { key: "receivedAt", header: C.receivedAt, cell: (row) => time(row.receivedAt) },
  {
    key: "receivedBy",
    header: C.receivedBy,
    cell: (row) => <span className={CELL.text}>{row.receivedByName ?? EMPTY_CELL}</span>,
  },
  { key: "confirmedAt", header: C.confirmedAt, cell: (row) => time(row.confirmedAt) },
  {
    key: "status",
    header: C.status,
    className: "whitespace-nowrap",
    cell: (row) => (
      <StatusDot
        domain="receipt"
        status={isApiStatus(row.status) ? RECEIPT_STATUS_BY_API[row.status] : row.status}
        size="sm"
      />
    ),
  },
];

/**
 * Phiếu nhập của Đơn sản xuất (docs 17 §4.3 bước 11, docs 03): số phiếu (link chi tiết), kho, số thùng (phiếu bàn giao:
 * đã đếm / đã bàn giao), mở / xác nhận lúc, trạng thái.
 */
export function ReceiptsTable({ orderId }: { orderId: string }) {
  const receipts = useProductionOrderReceipts(orderId, true);
  if (receipts.isPending) return <Skeleton className="h-24 w-full" />;
  if (receipts.isError) return <p className="text-ink-tertiary py-2 text-sm">{L.receiptsError}</p>;
  return (
    <DataTable
      columns={COLUMNS}
      data={receipts.data}
      rowKey={(row) => row.id}
      emptyState={<EmptyState title={L.receiptsEmpty} className={IN_TABLE_EMPTY_CLASS} />}
    />
  );
}
