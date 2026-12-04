"use client";

import { useState } from "react";

import { INVENTORY_LABELS, INVENTORY_PAGE_SIZES } from "@/constants/inventory";
import { PAGE_SIZE } from "@/constants/table";

import { textIncludes } from "@/lib/text-match";

import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";

import { lpnOfStockRows } from "../carton-selectors";
import { useWarehouseStockItems } from "../queries";
import { serverPage } from "./inventory-page";
import { InventoryError } from "./InventoryFeedback";
import { useStockItemCartons } from "./StockItemLpns";
import { useStockItemFilters } from "./useStockItemFilters";
import { warehouseStockColumns } from "./warehouse-stock-columns";

import type { WarehouseOption } from "@/lib/references/warehouse-options";

// Oldest stock first, sorted by the backend (StockBrowsingImpl whitelist). BE d8c7694c dropped expiry
// and FEFO, so `expiryDate` is no longer sortable nor sent.
const OLDEST_FIRST = { field: "receivedAt", direction: "asc" } as const;
const L = INVENTORY_LABELS;
const F = L.stockItemsFilter;
/** EmptyState nằm trong thân bảng, bỏ khung (backoffice-erp-ui A7). */
const IN_TABLE = "rounded-none border-0 bg-transparent whitespace-normal";

/**
 * Every stock row of the SKU in one warehouse (ADR-0011: one row = one carton, its LPN first), any status, paged and
 * filtered by the backend (location / lot / status on the header); the LPN filter only narrows the loaded page. The
 * parent keys this section by warehouse and SKU, so choosing another one starts again at page 1.
 */
export function WarehouseStockItems({
  sku,
  warehouse,
}: {
  sku: string;
  warehouse: WarehouseOption;
}) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<number>(PAGE_SIZE.md);
  const filters = useStockItemFilters(() => setPage(1));
  const query = useWarehouseStockItems({
    warehouseId: warehouse.warehouseId,
    sku,
    ...filters.params,
    page: page - 1,
    size,
    sort: OLDEST_FIRST,
  });
  const lpns = useStockItemCartons(sku, warehouse.warehouseId);
  const title = `${L.stockItemsTitle} · ${warehouse.code}`;
  const items = query.data?.items ?? [];
  const lpnOf = lpns.canRead ? lpnOfStockRows(items, lpns.cartons, sku) : null;
  const lpnFilter = filters.state.stockLpn;
  const rows =
    lpnOf && lpnFilter.trim()
      ? items.filter((row) => textIncludes(lpnOf.get(row.stockItemId), lpnFilter))
      : items;
  const notes = [
    lpns.truncated && L.stockItemsLpnsTruncated,
    lpnFilter.trim() && F.lpnPageOnly,
  ].filter(Boolean);
  return (
    // Tiêu đề + chọn kho ở mục bao ngoài (`StockOverviewSection`); bảng tự có khung, không lồng card (B14)
    <div className="space-y-2" aria-busy={query.isFetching}>
      {notes.length > 0 && <p className="text-ink-tertiary text-xs">{notes.join(" ")}</p>}
      {query.isLoading ? (
        <PageSkeleton variant="list" />
      ) : query.isError ? (
        <InventoryError error={query.error} retry={() => void query.refetch()} />
      ) : (
        query.data && (
          <DataTable
            columns={warehouseStockColumns(lpnOf, filters)}
            data={rows}
            rowKey={(row) => row.stockItemId}
            caption={title}
            pageSize={size}
            pageSizeOptions={INVENTORY_PAGE_SIZES}
            serverPagination={serverPage(query.data, {
              setPage,
              setSize: (next) => {
                setSize(next);
                setPage(1);
              },
            })}
            emptyState={
              filters.hasFilters ? (
                <EmptyState
                  title={F.emptyTitle}
                  className={IN_TABLE}
                  action={
                    <Button type="button" variant="outline" size="sm" onClick={filters.reset}>
                      {F.clear}
                    </Button>
                  }
                />
              ) : (
                <EmptyState title={L.noStockItems} className={IN_TABLE} />
              )
            }
          />
        )
      )}
    </div>
  );
}
