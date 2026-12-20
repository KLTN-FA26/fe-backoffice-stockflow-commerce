"use client";

import { Fragment } from "react";
import { PanelRight } from "lucide-react";
import Link from "next/link";

import {
  ADMIN_ROUTES,
  ORDER_SHIPPING_WAREHOUSE_LABELS,
  PRODUCTION_LABELS,
  SHORT_BATCH_COLUMNS as C,
} from "@/constants";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  batchDrawBlockReason,
  isDrawableBatch,
} from "@/features/production-order/schedule-selectors";

import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { CELL, StackText } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { Button } from "@/components/ui/button";

import { formatWindow } from "../parts";

import type { ReactNode } from "react";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { ShortDeliveryBatch } from "@/features/production-order/schedule-schemas";

const L = PRODUCTION_LABELS.drawUp;

const batchKey = (batch: ShortDeliveryBatch) => batch.deliveryBatchId;

/**
 * Đợt giao còn thiếu chưa có Đơn sản xuất phủ (docs 17 §4.12 bước 47) — nơi Điều phối sản xuất bắt đầu lập Đơn sản
 * xuất (§4.3 bước 6). Bấm dòng / mã đơn / "Xem và lập" → `onOpen` mở panel chi tiết đợt (ai xem lịch cũng xem được;
 * nút lập trong panel chỉ khi có quyền). `extraColumns` cho lịch thêm cột
 * cờ trễ; `headerFilters` cho lịch gắn nút lọc trên header — khi có, header luôn hiện (cả khi rỗng) để còn chỉnh lọc.
 */
export function ShortBatchTable({
  batches,
  onOpen,
  extraColumns = [],
  empty,
  headerFilters,
  stickyHeader,
  reserveActions = false,
}: {
  batches: ShortDeliveryBatch[];
  onOpen?: (batch: ShortDeliveryBatch) => void;
  extraColumns?: ColumnDef<ShortDeliveryBatch>[];
  empty?: ReactNode;
  /** Nút lọc trên header theo key cột (`SHORT_BATCH_COLUMNS`). */
  headerFilters?: Partial<Record<string, ReactNode>>;
  /** Bảng chính của trang (lịch) → header dính, thân cuộn trong khung. */
  stickyHeader?: boolean;
  /** Keep the (empty) action column with no `onOpen`, so two stacked tables line their columns up. */
  reserveActions?: boolean;
}) {
  if (batches.length === 0 && !headerFilters)
    return empty ?? <p className="text-ink-tertiary py-6 text-center text-sm">{L.empty}</p>;
  const columns: ColumnDef<ShortDeliveryBatch>[] = [
    {
      key: C.ORDER,
      header: L.orderNumber,
      // Every column has a share of the width, read from the header (`fixedLayout`): the "Lập được" and "Chưa lập được"
      // tables stacked on one page line their columns up.
      headerClassName: "w-[16%]",
      cell: (row) => (
        <StackText
          main={
            onOpen && isDrawableBatch(row) ? (
              <Button
                type="button"
                variant="link"
                onClick={(event) => {
                  event.stopPropagation();
                  onOpen(row);
                }}
                className={cn(CELL.code, "h-auto p-0 hover:underline")}
              >
                {row.orderNumber}
              </Button>
            ) : (
              <Link
                href={ADMIN_ROUTES.orders.detail(row.salesOrderId)}
                className={cn(
                  CELL.code,
                  "text-accent-text focus-visible:ring-brand hover:underline focus-visible:ring-2 focus-visible:outline-none",
                )}
              >
                {row.orderNumber}
              </Link>
            )
          }
          sub={
            <>
              {`${L.batch} ${row.seq}`}
              {batchDrawBlockReason(row) && (
                <span className="text-ink-tertiary block whitespace-normal">
                  {batchDrawBlockReason(row)}
                </span>
              )}
            </>
          }
        />
      ),
    },
    {
      key: C.WINDOW,
      header: L.window,
      headerClassName: "w-[17%]",
      cell: (row) => (
        <span className={CELL.date}>{formatWindow(row.windowStart, row.windowEnd)}</span>
      ),
    },
    {
      key: C.WAREHOUSE,
      header: L.warehouse,
      headerClassName: "w-[12%]",
      // A code when the BE names it; never a cut id. No warehouse yet is a state, said in words, not in mono.
      cell: (row) =>
        row.shippingWarehouseCode ? (
          <span className={CELL.ref}>{row.shippingWarehouseCode}</span>
        ) : (
          <span className={CELL.sub}>
            {row.shippingWarehouseId ? "—" : ORDER_SHIPPING_WAREHOUSE_LABELS.card.none}
          </span>
        ),
    },
    {
      key: C.SHORT,
      header: L.shortCartons,
      align: "right",
      headerClassName: "w-[11%]",
      cell: (row) => <span className={CELL.number}>{formatNumber(row.shortCartons)}</span>,
    },
    {
      key: C.LINES,
      header: L.lines,
      headerClassName: "w-[21%]",
      // Nhiều SKU thì xuống dòng trong khung rộng cố định (ô bảng mặc định không bẻ dòng); mỗi "SKU × n" không bị bẻ giữa mã
      cell: (row) => (
        <span className={cn(CELL.ref, "block whitespace-normal")}>
          {/* Dấu ", " nằm NGOÀI khối không bẻ dòng — đó là chỗ trình duyệt được phép xuống dòng */}
          {row.lines.map((line, i) => (
            <Fragment key={`${line.sku}-${i}`}>
              {i > 0 && ", "}
              <span className="whitespace-nowrap">{`${line.sku} × ${line.cartons}`}</span>
            </Fragment>
          ))}
        </span>
      ),
    },
    ...extraColumns,
  ];
  if (onOpen || reserveActions)
    columns.push({
      key: C.ACTION,
      header: L.actions,
      align: "right",
      headerClassName: "w-[8%]",
      cell: (row) =>
        onOpen && isDrawableBatch(row) ? (
          <RowActionsMenu
            label={L.rowActions(row.orderNumber, row.seq)}
            actions={[{ label: L.openDetail, icon: PanelRight, onSelect: () => onOpen(row) }]}
          />
        ) : null,
    });
  return (
    <DataTable
      columns={withHeaderFilters(columns, headerFilters)}
      data={batches}
      rowKey={batchKey}
      caption={L.title}
      emptyState={empty}
      stickyHeader={stickyHeader}
      fixedLayout
      onRowClick={
        onOpen
          ? (row) => {
              if (isDrawableBatch(row)) onOpen(row);
            }
          : undefined
      }
    />
  );
}
