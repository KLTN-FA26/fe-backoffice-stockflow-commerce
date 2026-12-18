"use client";

import { useRouter } from "next/navigation";
import { CalendarClock } from "lucide-react";

import {
  ADMIN_ROUTES,
  COST_SHEET_PERMISSIONS,
  PRICING_REQUEST_PERMISSIONS,
  PRICING_ROUTE_PERMISSIONS,
} from "@/constants";
import { COSTING_OPEN_STATUS } from "@/constants/labels-cost-pricing";
import { PRICING_REQUEST_LABELS as L } from "@/constants/labels-pricing-request";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";

import { PRICING_REQUEST_COPY } from "./copy";
import { buildPricingRequestColumns } from "./list/columns";
import { pricingRequestHeaderFilters } from "./list/header-filters";
import { PricingRequestToolbar } from "./list/PricingRequestToolbar";
import { usePricingRequestListState } from "./list/usePricingRequestListState";

import type { PricingRequestRow } from "../types";
import type { PricingListMode } from "./list/usePricingRequestListState";

function ListContent({ mode }: { mode: PricingListMode }) {
  const router = useRouter();
  const can = usePermissionChecker();
  const canRead = can(PRICING_REQUEST_PERMISSIONS.read);
  const s = usePricingRequestListState(canRead, mode);
  const entersCosts = can(COST_SHEET_PERMISSIONS.create);
  // The routing queue opens the coordinator's screen; a request waiting a cost opens the accountant's cost entry.
  const hrefOf = (row: PricingRequestRow) => {
    if (mode === "routing") return ADMIN_ROUTES.pricingRoutes.detail(row.id);
    if (entersCosts && row.status === COSTING_OPEN_STATUS)
      return ADMIN_ROUTES.pricingRequests.costs(row.id);
    return ADMIN_ROUTES.pricingRequests.detail(row.id);
  };
  const open = (row: PricingRequestRow) => router.push(hrefOf(row));
  const columns = withHeaderFilters(
    buildPricingRequestColumns(hrefOf, open),
    pricingRequestHeaderFilters(s),
  );
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{mode === "routing" ? L.routingQueueTitle : L.pageTitle}</h1>
      {mode === "sales" && can(PRICING_REQUEST_PERMISSIONS.create) && (
        <HeaderActions>
          <HeaderCreateButton
            tooltip={L.createTooltip}
            aria-label={L.createAria}
            onClick={() => router.push(ADMIN_ROUTES.pricingRequests.create())}
          />
        </HeaderActions>
      )}
      {canRead && <PricingRequestToolbar s={s} />}
      <ServerTableBody
        query={s.query}
        canRead={canRead}
        columns={columns}
        rowKey={(row) => row.id}
        onRowClick={open}
        emptyInTable
        noun={L.noun}
        errorCopy={PRICING_REQUEST_COPY}
        hasFilters={s.hasFilters}
        onClearFilters={s.clearFilters}
        empty={{
          icon: <CalendarClock className="size-8" />,
          title: L.emptyTitle,
          description: L.emptyDescription,
        }}
        pageSize={s.pageSize}
        onPageChange={s.setPage}
        onPageSizeChange={s.changePageSize}
        stickyHeader
      />
    </div>
  );
}

/**
 * Yêu cầu xin giá (HOP-DONG-API §2.1) cho mọi vai trò; `mode="routing"` là hàng chờ chọn xưởng & kho của Điều phối
 * (mở màn khoá phương án). UI-only gating: BE kiểm lại và lọc khách theo Sale phụ trách.
 */
export function PricingRequestList({ mode = "sales" }: { mode?: PricingListMode }) {
  const page =
    mode === "routing" ? PRICING_ROUTE_PERMISSIONS.viewPage : PRICING_REQUEST_PERMISSIONS.viewPage;
  return (
    <PermissionBoundary permissions={[page]} variant="list">
      <ListContent mode={mode} />
    </PermissionBoundary>
  );
}
