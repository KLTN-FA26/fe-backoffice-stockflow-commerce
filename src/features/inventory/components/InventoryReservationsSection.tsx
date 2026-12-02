"use client";

import { useState } from "react";

import { INVENTORY_LABELS, INVENTORY_PAGE_SIZES } from "@/constants/inventory";
import { PAGE_SIZE } from "@/constants/table";

import { useWarehouseDirectory } from "@/lib/references/warehouse-options";

import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

import { useReservations } from "../queries";
import { selectWarehouseByCode } from "../selectors";
import { serverPage } from "./inventory-page";
import { InventoryError } from "./InventoryFeedback";
import { reservationColumns } from "./reservation-columns";
import { useReservationFilters } from "./useReservationFilters";

/**
 * Holds on one SKU (mounted only with inventory-reservations:READ), newest first as the backend
 * orders them. Needs no stock permission: a reservation-only user filters by SKU alone. When a
 * warehouse is open in the stock section, the user may narrow to it — off by default.
 */
const F = INVENTORY_LABELS.stockItemsFilter;
/** EmptyState nằm trong thân bảng, bỏ khung (backoffice-erp-ui A7). */
const IN_TABLE = "rounded-none border-0 bg-transparent whitespace-normal";

export function InventoryReservationsSection({
  sku,
  warehouseCode,
  lockWarehouse = false,
  titled = true,
}: {
  sku: string;
  warehouseCode: string | null;
  /** Tab "Kho": luôn thu hẹp về `warehouseCode`, không cho bỏ. */
  lockWarehouse?: boolean;
  /** Mục nằm trong tab cùng tên → không lặp tiêu đề (backoffice-erp-ui B14). */
  titled?: boolean;
}) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<number>(PAGE_SIZE.md);
  const [onlyWarehouse, setOnlyWarehouse] = useState(lockWarehouse);
  // A selected display code is not an identity until the permitted directory resolves it.
  // Khoá theo kho của tab: tab đã biết mã kho — không cần tra danh mục, không có lúc nào gửi thiếu kho
  const directory = useWarehouseDirectory(warehouseCode !== null && !lockWarehouse);
  const resolvedWarehouse =
    warehouseCode && directory.data && !directory.isError
      ? selectWarehouseByCode(directory.data, warehouseCode)
      : null;
  const warehouse = lockWarehouse
    ? (warehouseCode ?? undefined)
    : onlyWarehouse && resolvedWarehouse
      ? resolvedWarehouse.code
      : undefined;
  // Another warehouse opened while narrowed is a different filter: start again at page 1.
  const [pagedFor, setPagedFor] = useState(warehouse);
  if (pagedFor !== warehouse) {
    setPagedFor(warehouse);
    setPage(1);
  }
  const filters = useReservationFilters(() => setPage(1));
  const query = useReservations({ sku, warehouse, status: filters.status, page: page - 1, size });
  const rows = query.data?.items.filter(filters.matches) ?? [];

  const filter = resolvedWarehouse && !lockWarehouse && (
    <div className="flex items-center gap-2">
      <Checkbox
        id="inventory-reservations-warehouse"
        checked={onlyWarehouse}
        onCheckedChange={(checked) => {
          setOnlyWarehouse(checked === true);
          setPage(1);
        }}
      />
      <Label htmlFor="inventory-reservations-warehouse">
        {INVENTORY_LABELS.onlySelectedWarehouse} (<span className="font-mono">{warehouseCode}</span>
        )
      </Label>
    </div>
  );

  const body = (
    <div className="space-y-2" aria-busy={query.isFetching}>
      {filters.pageOnly && <p className="text-ink-tertiary text-xs">{F.pageOnly}</p>}
      {query.isLoading ? (
        <PageSkeleton variant="list" />
      ) : query.isError ? (
        <InventoryError error={query.error} retry={() => void query.refetch()} />
      ) : (
        query.data && (
          <DataTable
            columns={reservationColumns(filters)}
            data={rows}
            rowKey={(hold) => hold.reservationId}
            caption={INVENTORY_LABELS.reservationsTitle}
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
                  title={F.holdsEmptyTitle}
                  className={IN_TABLE}
                  action={
                    <Button type="button" variant="outline" size="sm" onClick={filters.reset}>
                      {F.clear}
                    </Button>
                  }
                />
              ) : (
                <EmptyState title={INVENTORY_LABELS.noReservations} className={IN_TABLE} />
              )
            }
          />
        )
      )}
    </div>
  );

  // Bảng tự có khung → mục `bare`, lọc kho bên phải thanh tiêu đề (backoffice-erp-ui B13, B14)
  if (!titled)
    return (
      <div className="space-y-3">
        {filter && <div className="flex justify-end">{filter}</div>}
        {body}
      </div>
    );
  return (
    <DetailSection bare title={INVENTORY_LABELS.reservationsTitle} actions={filter || undefined}>
      {body}
    </DetailSection>
  );
}
