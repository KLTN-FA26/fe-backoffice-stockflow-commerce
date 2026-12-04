"use client";

import { useState } from "react";

import {
  INVENTORY_LABELS,
  INVENTORY_PAGE_SIZES,
  STOCK_MOVEMENT_LABELS,
  STOCK_MOVEMENT_TYPES,
  STOCK_STATUS_FILTER_VALUES,
  enumLabel,
} from "@/constants/inventory";
import { INVENTORY_PERMISSIONS } from "@/constants/permissions";
import { PAGE_SIZE } from "@/constants/table";

import { usePermissionChecker } from "@/lib/auth";

import {
  ColumnFilterButton,
  HeaderMultiOptionFilter,
  HeaderOptionFilter,
  withHeaderFilters,
} from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";

import { useMovements } from "../queries";
import { InventoryError, InventoryNoMovements } from "./InventoryFeedback";
import { buildMovementColumns } from "./inventory-columns";
import { serverPage } from "./inventory-page";
import { useSkuMovementFilters } from "./useSkuMovementFilters";

import type { SkuMovementFilters } from "./useSkuMovementFilters";

// Mục đã thuộc một SKU — bỏ cột SKU lặp lại trên mọi dòng
const MOVEMENT_COLUMNS = buildMovementColumns().filter((column) => column.key !== "sku");

const L = INVENTORY_LABELS;
const F = L.stockItemsFilter;
const STATUS_OPTIONS = STOCK_STATUS_FILTER_VALUES.map((value) => ({
  value,
  label: enumLabel(L.stockStatusLabel, value),
}));
const TYPE_OPTIONS = STOCK_MOVEMENT_TYPES.map((value) => ({
  value,
  label: STOCK_MOVEMENT_LABELS[value],
}));
/** EmptyState nằm trong thân bảng, bỏ khung (backoffice-erp-ui A7). */
const IN_TABLE = "rounded-none border-0 bg-transparent whitespace-normal";

function columns(filters: SkuMovementFilters) {
  const { state } = filters;
  const search = (label: string, value: string, onChange: (value: string) => void) => (
    <ColumnFilterButton
      label={label}
      value={value}
      placeholder={F.placeholder(label)}
      onChange={onChange}
    />
  );
  return withHeaderFilters(MOVEMENT_COLUMNS, {
    type: (
      <HeaderOptionFilter
        label={L.movementType.toLocaleLowerCase("vi")}
        value={state.moveType}
        options={TYPE_OPTIONS}
        onChange={filters.setType}
        searchPlaceholder={F.typeSearch}
        emptyLabel={F.typeNone}
      />
    ),
    lpn: search(L.stockItemsLpns, state.moveLpn, filters.setLpn),
    status: (
      <HeaderMultiOptionFilter
        label={L.status.toLocaleLowerCase("vi")}
        values={state.moveStatus}
        options={STATUS_OPTIONS}
        onToggle={filters.toggleStatus}
        onClear={filters.clearStatus}
        searchPlaceholder={F.statusSearch}
        emptyLabel={F.statusNone}
      />
    ),
    // BE `location` khớp đúng một mã ở phía đi hoặc đến — gắn lên cột "Từ vị trí"
    fromLocation: search(L.location, state.moveLocation, filters.setLocation),
  });
}

/**
 * Sổ kho của một SKU (`GET /inventory/movements?sku=`), mới nhất trước như BE trả. Trong tab "Kho" chỉ dòng của kho đó
 * (`warehouseId`). Lọc trên header LPN / vị trí / loại là tham số BE. Chỉ mount khi có inventory-stock-movements:READ —
 * UI-only, Backend phải re-check (StockOperationsController).
 */
export function SkuMovementsSection({
  sku,
  warehouseId,
}: {
  sku: string;
  /** Tab "Kho": id kho của tab — sổ kho chỉ của kho này. */
  warehouseId?: string;
}) {
  const can = usePermissionChecker();
  if (!can(INVENTORY_PERMISSIONS.movementRead)) return null;
  return <SkuMovementsContent sku={sku} warehouseId={warehouseId} />;
}

function SkuMovementsContent({ sku, warehouseId }: { sku: string; warehouseId?: string }) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<number>(PAGE_SIZE.md);
  const filters = useSkuMovementFilters(() => setPage(1));
  const query = useMovements({ sku, warehouseId, ...filters.params, page: page - 1, size });

  return (
    // Nằm trong tab cùng tên → không lặp tiêu đề; bảng tự có khung, không lồng card (backoffice-erp-ui B14)
    <div className="space-y-2" aria-busy={query.isFetching}>
      {filters.statusPageOnly && <p className="text-ink-tertiary text-xs">{F.statusPageOnly}</p>}
      {query.isLoading ? (
        <PageSkeleton variant="list" />
      ) : query.isError ? (
        <InventoryError error={query.error} retry={() => void query.refetch()} />
      ) : (
        query.data && (
          <DataTable
            columns={columns(filters)}
            data={query.data.items.filter(filters.matches)}
            rowKey={(row) => row.movementId}
            caption={L.skuMovementsTitle}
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
                  title={F.movementsEmptyTitle}
                  className={IN_TABLE}
                  action={
                    <Button type="button" variant="outline" size="sm" onClick={filters.reset}>
                      {F.clear}
                    </Button>
                  }
                />
              ) : (
                <InventoryNoMovements />
              )
            }
          />
        )
      )}
    </div>
  );
}
