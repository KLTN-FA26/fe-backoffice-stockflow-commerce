"use client";

import { useRouter } from "next/navigation";
import { GitBranch } from "lucide-react";
import { parseAsInteger, parseAsStringLiteral, useQueryState } from "nuqs";

import { ADMIN_ROUTES, PAGE_SIZE, ROUTE_CHANGE_PERMISSIONS } from "@/constants";
import { ROUTE_CHANGE_STATUS_LABELS } from "@/constants/labels-pricing-request";
import { ROUTE_CHANGE_LABELS as C } from "@/constants/labels-pricing-request-form";
import { ROUTE_CHANGE_STATUSES } from "@/constants/quote-costing";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { HeaderOptionFilter, withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { codeCell, dateCell, textCell } from "@/components/shared/column-helpers";

import { useRouteChanges } from "../../queries";
import { routeChangeSummary } from "./route-change-text";
import { RouteChangeStatusTag } from "../PricingRequestTags";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { RouteChange, RouteChangeStatus } from "../../types";

const COPY = {
  pageTitle: C.pageTitle,
  notFoundTitle: C.notFoundTitle,
  notFoundDescription: C.notFoundDescription,
  forbiddenDescription: C.forbiddenDescription,
  noReadDescription: C.noReadDescription,
};
const STATUS_OPTIONS = ROUTE_CHANGE_STATUSES.map((value) => ({
  value,
  label: ROUTE_CHANGE_STATUS_LABELS[value],
}));

function ListContent() {
  const router = useRouter();
  const can = usePermissionChecker();
  const canRead = can(ROUTE_CHANGE_PERMISSIONS.read);
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const [status, setStatus] = useQueryState("status", parseAsStringLiteral(ROUTE_CHANGE_STATUSES));
  const query = useRouteChanges(
    { page: page - 1, size: PAGE_SIZE.md, status },
    { enabled: canRead },
  );
  const open = (row: RouteChange) => router.push(ADMIN_ROUTES.routeChanges.detail(row.id));
  const columns: ColumnDef<RouteChange>[] = [
    codeCell<RouteChange>("request", C.col.request, (row) => row.requestNumber, { onClick: open }),
    textCell<RouteChange>("customer", C.col.customer, (row) => row.customerName),
    textCell<RouteChange>("change", C.col.change, routeChangeSummary),
    textCell<RouteChange>("reason", C.col.reason, (row) => row.reason, { lineClamp: true }),
    textCell<RouteChange>("requestedBy", C.col.requestedBy, (row) => row.requestedBy.name),
    dateCell<RouteChange>("requestedAt", C.col.requestedAt, (row) => row.requestedAt, {
      withTime: true,
    }),
    {
      key: "status",
      header: C.col.status,
      cell: (row) => <RouteChangeStatusTag status={row.status} />,
    },
  ];
  const filtered = withHeaderFilters(columns, {
    status: (
      <HeaderOptionFilter
        label={C.filterStatus}
        searchPlaceholder={C.filterStatus}
        emptyLabel={C.emptyTitle}
        value={status}
        options={STATUS_OPTIONS}
        onChange={(next) => {
          void setStatus((next as RouteChangeStatus | null) ?? null);
          void setPage(1);
        }}
      />
    ),
  });
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{C.pageTitle}</h1>
      <ServerTableBody
        query={query}
        canRead={canRead}
        columns={filtered}
        rowKey={(row) => row.id}
        onRowClick={open}
        emptyInTable
        noun={C.noun}
        errorCopy={COPY}
        hasFilters={status !== null}
        onClearFilters={() => void setStatus(null)}
        empty={{
          icon: <GitBranch className="size-8" />,
          title: C.emptyTitle,
          description: C.emptyDescription,
        }}
        pageSize={PAGE_SIZE.md}
        onPageChange={(zeroBased) => void setPage(zeroBased + 1)}
        onPageSizeChange={() => void setPage(1)}
        stickyHeader
      />
    </div>
  );
}

/** Đổi phương án (HOP-DONG-API §5): hàng chờ Kế toán (`REQUESTED`) và QLKD (`AWAITING_APPROVAL`). */
export function RouteChangeList() {
  return (
    <PermissionBoundary permissions={[ROUTE_CHANGE_PERMISSIONS.viewPage]} variant="list">
      <ListContent />
    </PermissionBoundary>
  );
}

export const ROUTE_CHANGE_COPY = COPY;
