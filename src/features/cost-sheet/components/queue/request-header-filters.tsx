"use client";

import { COST_REQUEST_STATUSES } from "@/constants/quote-costing";
import { COST_REQUEST_STATUS_LABELS } from "@/constants/labels-quote-costing";
import { CUSTOMER_PERMISSIONS } from "@/constants";
import { COST_REQUEST_LABELS } from "@/constants/labels-cost-request";
import { useCan } from "@/lib/auth/components/Can";
import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { HeaderFilterPopover, HeaderOptionFilter } from "@/components/shared/ColumnHeaderFilter";

import { NOTE } from "../shared";

import type { ReactNode } from "react";
import type { CostRequestFilters } from "./useCostRequestFilters";

const L = COST_REQUEST_LABELS;
const F = L.filter;
export const STATUS_OPTIONS = COST_REQUEST_STATUSES.map((value) => ({
  value,
  label: COST_REQUEST_STATUS_LABELS[value],
}));
export const OVERDUE_OPTIONS = [
  { value: "true", label: F.overdueOnly },
  { value: "false", label: F.notOverdue },
] as const;

function CustomerFilter({ filters }: { filters: CostRequestFilters }) {
  const canPick = useCan(CUSTOMER_PERMISSIONS.read);
  return (
    <HeaderFilterPopover
      label={F.customer}
      active={filters.customer !== ""}
      onClear={() => filters.set({ customer: null })}
      className="w-80"
    >
      <div className="px-1 pt-1">
        {canPick ? (
          <CustomerPicker
            idPrefix="cost-request-filter"
            mode="filter"
            value={filters.customer}
            onChange={(id) => filters.set({ customer: id || null })}
          />
        ) : (
          <p className={NOTE}>{F.customerNoPicker}</p>
        )}
      </div>
    </HeaderFilterPopover>
  );
}

/** Header filters (backoffice-erp-ui §5): status, overdue, customer — the three the BE takes. */
export function costRequestHeaderFilters(
  filters: CostRequestFilters,
): Partial<Record<string, ReactNode>> {
  return {
    status: (
      <HeaderOptionFilter
        label={F.status}
        value={filters.status}
        options={STATUS_OPTIONS}
        onChange={(value) =>
          filters.set({ status: STATUS_OPTIONS.find((o) => o.value === value)?.value ?? null })
        }
        searchPlaceholder={F.statusSearch}
        emptyLabel={F.statusEmpty}
      />
    ),
    dueAt: (
      <HeaderOptionFilter
        label={F.overdue}
        value={filters.overdue === null ? null : String(filters.overdue)}
        options={OVERDUE_OPTIONS}
        onChange={(value) => filters.set({ overdue: value === null ? null : value === "true" })}
        searchPlaceholder={F.overdue}
        emptyLabel={F.statusEmpty}
      />
    ),
    customer: <CustomerFilter filters={filters} />,
  };
}
