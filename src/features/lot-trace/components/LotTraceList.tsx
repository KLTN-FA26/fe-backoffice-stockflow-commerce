"use client";

import { useRouter } from "next/navigation";
import { PackageSearch } from "lucide-react";

import { LOT_TRACE_PERMISSIONS } from "@/constants/permissions";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";

import { LOT_TRACE_LABELS as L } from "../labels";
import { useLots } from "../queries";
import { lotDetailHref } from "../selectors";

import { LOT_TRACE_COPY } from "./copy";
import { LOT_COLUMNS } from "./lot-columns";
import { LotTraceFilters } from "./LotTraceFilters";
import { useLotTraceFilters } from "./useLotTraceFilters";

function LotListContent() {
  const router = useRouter();
  // UI-only: BE kiểm lại `inventory-lot-traces:READ` và phạm vi kho.
  const canRead = useCan(LOT_TRACE_PERMISSIONS.read);
  const s = useLotTraceFilters();
  const query = useLots(s.params, { enabled: canRead });
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canRead && <LotTraceFilters s={s} rows={query.data?.items ?? []} />}
      <ServerTableBody
        query={query}
        canRead={canRead}
        columns={LOT_COLUMNS}
        rowKey={(lot) => lot.lotId}
        onRowClick={(lot) => router.push(lotDetailHref(lot.lotId, s.params.warehouseId))}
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
      />
    </div>
  );
}

/**
 * Truy xuất lô (HOP-DONG-API-1 §E10, docs 20 §4.7): tìm lô theo SKU / mã lô / kho / ngày nhập / đơn (`?orderId=` từ
 * trang đơn — L-1). Cổng trang `inventory-lot-traces:VIEW_PAGE` + `:READ` (UI-only, BE kiểm lại).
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
