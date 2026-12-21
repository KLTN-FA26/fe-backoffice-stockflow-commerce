"use client";

import { useRouter } from "next/navigation";
import { PackageSearch } from "lucide-react";

import { LOT_TRACE_PERMISSIONS } from "@/constants/permissions";
import { STORAGE_KEYS } from "@/constants/storage-keys";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";

import { LOT_TRACE_LABELS as L } from "../labels";
import { useLots } from "../queries";
import { lotDetailHref } from "../selectors";

import { LOT_TRACE_COPY } from "./copy";
import { buildLotColumns, LOT_COLUMN_KEYS, LOT_LOCKED_COLUMNS } from "./lot-columns";
import { LotTraceToolbar, useWarehouseChoices } from "./LotTraceToolbar";
import { useLotTraceFilters } from "./useLotTraceFilters";

import type { Lot } from "../types";

const COLUMN_OPTIONS = { locked: LOT_LOCKED_COLUMNS };

function LotListContent() {
  const router = useRouter();
  // UI-only: BE kiểm lại `inventory-lot-traces:READ` và phạm vi kho.
  const canRead = useCan(LOT_TRACE_PERMISSIONS.read);
  const s = useLotTraceFilters();
  const query = useLots(s.params, { enabled: canRead });
  const columnState = useColumnVisibility(
    STORAGE_KEYS.adminLotTraceColumns,
    LOT_COLUMN_KEYS,
    COLUMN_OPTIONS,
  );
  const warehouses = useWarehouseChoices(query.data?.items ?? [], s.values.warehouseId);
  const open = (lot: Lot) => router.push(lotDetailHref(lot.lotId, s.params.warehouseId));
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canRead && (
        <LotTraceToolbar
          s={s}
          warehouses={warehouses}
          columns={columnState}
          onResetColumns={columnState.reset}
        />
      )}
      <ServerTableBody
        query={query}
        canRead={canRead}
        columns={buildLotColumns({ visible: columnState.visible, s, warehouses, open })}
        rowKey={(lot) => lot.lotId}
        dense
        onRowClick={open}
        noun={L.noun}
        errorCopy={LOT_TRACE_COPY}
        hasFilters={s.hasFilters}
        onClearFilters={s.clear}
        empty={{
          icon: <PackageSearch className="size-8" />,
          title: L.emptyTitle,
          description: L.emptyDescription,
        }}
        pageSize={s.paged.pageSize}
        onPageChange={s.paged.goToPage}
        onPageSizeChange={s.paged.changePageSize}
        stickyHeader
        emptyInTable
      />
    </div>
  );
}

/**
 * Truy xuất lô (HOP-DONG-API-1 §E10, docs 20 §4.7): tìm lô theo mã lô / SKU / kho / ngày có biến động / đơn (`?orderId=`
 * từ trang đơn — L-1). Cổng trang `inventory-lot-traces:VIEW_PAGE` + `:READ` (UI-only, BE kiểm lại).
 */
export function LotTraceList() {
  return (
    <PermissionBoundary
      permissions={[LOT_TRACE_PERMISSIONS.viewPage, LOT_TRACE_PERMISSIONS.read]}
      variant="list"
    >
      <LotListContent />
    </PermissionBoundary>
  );
}
