"use client";

import Link from "next/link";

import { Eye } from "lucide-react";

import { ADMIN_ROUTES, INVENTORY_ITEM_COLUMNS as C, UI_LABELS } from "@/constants";
import { stockStatusDisplay } from "@/constants/inventory";
import { formatDate, formatNumber } from "@/lib/format";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { CELL, EmptyCell, refCell, stackCell } from "@/components/shared/column-helpers";
import { StatusDot } from "@/components/shared/StatusDot";

import { ACTIONS_COLUMN, COLUMN_LABELS } from "./constants";
import { sortableColumns } from "./sort";

import type { ReactNode } from "react";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { InventoryItemSummary } from "@/features/inventory-item/types";

type ItemColumn = ColumnDef<InventoryItemSummary> & { key: string };

const X = UI_LABELS.inventoryItem.cell;

/** Ô số căn phải: số chính mono + dòng phụ (thùng…). Vắng số = không có quyền xem tồn (BE bỏ field null) → "—". */
function qtyCell(main: number | null | undefined, sub?: ReactNode) {
  if (main === null || main === undefined) return <EmptyCell />;
  return (
    <span className="flex flex-col items-end gap-0.5">
      <span className={CELL.number}>{formatNumber(main)}</span>
      {sub && <span className={CELL.sub}>{sub}</span>}
    </span>
  );
}

const cartons = (count: number | null | undefined) =>
  count === null || count === undefined || count === 0 ? undefined : X.cartons(count);

/**
 * Cột bảng tồn theo SKU (BE `InventoryItemSummaryResponse`, #555): SKU + tên sản phẩm / SKU riêng, tồn · khả dụng · có thể
 * bán (kèm số thùng), giữ / phân bổ, theo trạng thái tồn, kho, lô, di chuyển gần nhất. Cột sort được theo quyền
 * (`sortableColumns` — BE #556). `withWarehouses` false trong tab Kho (số đã là của một kho).
 */
export function buildInventoryItemColumns(
  detailHref: (id: string) => string = ADMIN_ROUTES.inventoryItems.detail,
  { canReadStock = false, withWarehouses = true } = {},
): ItemColumn[] {
  const sortable = sortableColumns(canReadStock);
  const columns: ItemColumn[] = [
    {
      key: C.SKU,
      header: COLUMN_LABELS[C.SKU],
      className: "min-w-64 max-w-80",
      cell: (row) => (
        <span className="flex min-w-0 flex-col gap-0.5">
          <Link
            href={detailHref(row.id)}
            className={`${CELL.code} hover:underline`}
            onClick={(event) => event.stopPropagation()}
          >
            {row.sku}
          </Link>
          {(row.variantName ?? row.productName) && (
            <span
              className={`${CELL.sub} truncate`}
              title={row.variantName ?? row.productName ?? ""}
            >
              {row.variantName ?? row.productName}
            </span>
          )}
        </span>
      ),
    },
    {
      // BE #571: khách sở hữu SKU riêng — "—" với mã biến thể danh mục
      ...stackCell<InventoryItemSummary>(
        C.CUSTOMER,
        COLUMN_LABELS[C.CUSTOMER],
        (row) => row.ownerCustomerName,
        (row) => row.ownerCustomerCode,
      ),
      className: "min-w-40 max-w-64",
    },
    {
      key: C.ON_HAND,
      header: COLUMN_LABELS[C.ON_HAND],
      align: "right",
      className: "min-w-28",
      cell: (row) =>
        row.onHand === 0 ? (
          <span className={CELL.sub}>{X.noStock}</span>
        ) : (
          qtyCell(row.onHand, cartons(row.onHandCartons))
        ),
    },
    {
      key: C.AVAILABLE,
      header: COLUMN_LABELS[C.AVAILABLE],
      align: "right",
      className: "min-w-28",
      cell: (row) => qtyCell(row.available, cartons(row.availableCartons)),
    },
    {
      key: C.ATP,
      header: COLUMN_LABELS[C.ATP],
      align: "right",
      className: "min-w-32",
      cell: (row) => qtyCell(row.atp, cartons(row.atpCartons)),
    },
    {
      key: C.HELD,
      header: COLUMN_LABELS[C.HELD],
      align: "right",
      className: "min-w-40",
      cell: (row) =>
        row.reserved === null || row.reserved === undefined ? (
          <EmptyCell />
        ) : (
          <span className={CELL.sub}>{X.held(row.reserved, row.allocated ?? 0)}</span>
        ),
    },
    {
      key: C.BY_STATUS,
      header: COLUMN_LABELS[C.BY_STATUS],
      className: "min-w-44",
      cell: (row) => {
        const entries = Object.entries(row.byStatus ?? {});
        if (entries.length === 0) return <EmptyCell />;
        return (
          <span className="flex flex-col gap-1">
            {entries.map(([status, qty]) => (
              <span key={status} className="flex items-center gap-2">
                <StatusDot domain="stock" status={stockStatusDisplay(status)} size="sm" />
                <span className={CELL.number}>{formatNumber(qty)}</span>
              </span>
            ))}
          </span>
        );
      },
    },
    ...(withWarehouses
      ? [
          {
            key: C.WAREHOUSES,
            header: COLUMN_LABELS[C.WAREHOUSES],
            className: "min-w-32",
            cell: (row: InventoryItemSummary) =>
              row.warehouses && row.warehouses.length > 0 ? (
                <span className="flex flex-col gap-0.5">
                  {row.warehouses.map((w) => (
                    <span key={w.code} title={w.name ?? w.code} className={CELL.ref}>
                      {X.warehouseQty(w.code, w.onHand)}
                    </span>
                  ))}
                </span>
              ) : (
                <EmptyCell />
              ),
          },
        ]
      : []),
    {
      key: C.LOTS,
      header: COLUMN_LABELS[C.LOTS],
      className: "min-w-36",
      cell: (row) =>
        row.lotCount === null || row.lotCount === undefined || row.lotCount === 0 ? (
          <EmptyCell />
        ) : (
          <span className="flex flex-col gap-0.5">
            <span className={CELL.number}>{X.lots(row.lotCount)}</span>
            {row.oldestLotReceivedAt && (
              <span className={CELL.sub}>{X.oldestLot(formatDate(row.oldestLotReceivedAt))}</span>
            )}
          </span>
        ),
    },
    {
      key: C.LAST_MOVEMENT,
      header: COLUMN_LABELS[C.LAST_MOVEMENT],
      className: "min-w-40",
      cell: (row) =>
        row.lastMovementAt ? (
          <span className="flex flex-col gap-0.5">
            <span className={CELL.text}>{formatDate(row.lastMovementAt)}</span>
            {row.lastOutboundAt && (
              <span className={CELL.sub}>{X.lastOutbound(formatDate(row.lastOutboundAt))}</span>
            )}
          </span>
        ) : (
          <EmptyCell />
        ),
    },
    {
      ...refCell<InventoryItemSummary>(C.UOM, COLUMN_LABELS[C.UOM], (row) => row.unitOfMeasure),
      className: "min-w-28",
    },
    {
      ...refCell<InventoryItemSummary>(C.BARCODE, COLUMN_LABELS[C.BARCODE], (row) => row.barcode),
      className: "min-w-44",
    },
  ];
  return columns.map((column) =>
    sortable.includes(column.key) ? { ...column, sortable: true } : column,
  );
}

/** Cột "Thao tác" cuối dòng (nút xem) — luôn hiện, không nằm trong ẩn/hiện cột. */
export const inventoryItemViewColumn = (
  detailHref: (id: string) => string = ADMIN_ROUTES.inventoryItems.detail,
): ColumnDef<InventoryItemSummary> => ({
  key: ACTIONS_COLUMN.key,
  header: ACTIONS_COLUMN.header,
  className: "w-20",
  cell: (row) => (
    <RowActionsMenu
      label={`Thao tác — ${row.sku}`}
      actions={[{ label: "Xem chi tiết", icon: Eye, href: detailHref(row.id) }]}
    />
  ),
});
