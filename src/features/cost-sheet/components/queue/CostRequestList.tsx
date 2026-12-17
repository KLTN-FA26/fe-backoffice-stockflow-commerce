"use client";

import { COST_STORAGE_KEYS } from "../../local-constants";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Inbox } from "lucide-react";

import { ADMIN_ROUTES, COST_REQUEST_PERMISSIONS, CUSTOMER_PERMISSIONS } from "@/constants";
import { COST_REQUEST_LABELS } from "@/constants/labels-cost-request";
import { usePagedList } from "@/hooks/use-paged-list";
import { useCan, usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { ListToolbar } from "@/components/shared/ListToolbar";

import { costRequestActions, liveQuoteRequestOf } from "../../lifecycle";
import { useCostRequests } from "../../queries";
import { COST_REQUEST_COPY } from "../shared";
import { CancelCostRequestDialog } from "./CancelCostRequestDialog";
import { EnterForRequestDialog } from "./EnterForRequestDialog";
import { COST_REQUEST_COLUMNS, requestActionColumn } from "./cost-request-columns";
import {
  costRequestHeaderFilters,
  OVERDUE_OPTIONS,
  STATUS_OPTIONS,
} from "./request-header-filters";
import { RequestComparisonDialog } from "./RequestComparisonDialog";
import { useCostRequestFilters } from "./useCostRequestFilters";

import type { CostRequest } from "../../types";

const L = COST_REQUEST_LABELS;
const S = L.summary;
const SORTABLE = new Set(["sku", "dueAt"]);
type Open = { kind: "enter" | "compare" | "cancel"; request: CostRequest } | null;

function CostRequestListContent() {
  const router = useRouter();
  const canRead = useCan(COST_REQUEST_PERMISSIONS.read);
  // UI only — the BE re-checks every action (and scopes Sales Staff to their customers)
  const can = usePermissionChecker();
  const canPickCustomer = useCan(CUSTOMER_PERMISSIONS.read);
  const paged = usePagedList(COST_STORAGE_KEYS.requestsList, SORTABLE);
  const filters = useCostRequestFilters(paged.resetPage);
  const [open, setOpen] = useState<Open>(null);
  const query = useCostRequests(
    {
      page: paged.apiPage,
      size: paged.pageSize,
      sort: paged.apiSort,
      status: filters.status ?? undefined,
      overdue: filters.overdue ?? undefined,
      customerId: filters.customer || undefined,
    },
    { enabled: canRead },
  );
  const named = query.data?.items.find((r) => r.customerId === filters.customer)?.customerName;
  const columns = withHeaderFilters(
    [
      ...COST_REQUEST_COLUMNS,
      requestActionColumn({
        actionsOf: (r) => costRequestActions(r, can),
        onEnter: (request) => setOpen({ kind: "enter", request }),
        onEnterAll: (r) => {
          const quoteRequestId = liveQuoteRequestOf(r);
          if (quoteRequestId) router.push(ADMIN_ROUTES.costRequests.quoteRequest(quoteRequestId));
        },
        onCompare: (request) => setOpen({ kind: "compare", request }),
        onCancel: (request) => setOpen({ kind: "cancel", request }),
        onFilterCustomer: canPickCustomer
          ? undefined
          : (r) => filters.set({ customer: r.customerId }),
      }),
    ],
    costRequestHeaderFilters(filters),
  );
  const close = () => setOpen(null);

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canRead && (
        <ListToolbar<never, never, never>
          controlsIn="summary"
          summaryItems={[
            {
              label: S.status,
              value: STATUS_OPTIONS.find((o) => o.value === filters.status)?.label ?? "Tất cả",
              active: filters.status !== "OPEN",
              onClear: () => filters.set({ status: "OPEN" }),
            },
            ...(filters.overdue === null
              ? []
              : [
                  {
                    label: S.overdue,
                    value:
                      OVERDUE_OPTIONS.find((o) => o.value === String(filters.overdue))?.label ?? "",
                    active: true,
                    onClear: () => filters.set({ overdue: null }),
                  },
                ]),
            ...(filters.customer
              ? [
                  {
                    label: S.customer,
                    value: named ?? "Đang lọc",
                    active: true,
                    onClear: () => filters.set({ customer: null }),
                  },
                ]
              : []),
          ]}
          onResetAll={filters.clear}
          resetDisabled={!filters.hasFilters}
        />
      )}
      <ServerTableBody
        query={query}
        canRead={canRead}
        columns={columns}
        rowKey={(r) => r.id}
        flagRow={(r) => r.overdue}
        noun={L.noun}
        errorCopy={COST_REQUEST_COPY}
        hasFilters={filters.hasFilters}
        onClearFilters={filters.clear}
        empty={{
          icon: <Inbox className="size-8" />,
          title: L.emptyTitle,
          description: L.emptyDescription,
        }}
        pageSize={paged.pageSize}
        onPageChange={paged.goToPage}
        onPageSizeChange={paged.changePageSize}
        sorting={paged.sorting}
        stickyHeader
        emptyInTable
      />
      {open?.kind === "enter" && <EnterForRequestDialog request={open.request} onClose={close} />}
      {open?.kind === "compare" && (
        <RequestComparisonDialog request={open.request} onClose={close} />
      )}
      {open?.kind === "cancel" && (
        <CancelCostRequestDialog request={open.request} onClose={close} />
      )}
    </div>
  );
}

/** Chờ giá vốn (BR-Q20, BR-Q21): what Sales asked a cost for; the Accountant enters it, Sales may cancel. */
export function CostRequestList() {
  return (
    <PermissionBoundary permissions={[COST_REQUEST_PERMISSIONS.read]} variant="list">
      <CostRequestListContent />
    </PermissionBoundary>
  );
}
