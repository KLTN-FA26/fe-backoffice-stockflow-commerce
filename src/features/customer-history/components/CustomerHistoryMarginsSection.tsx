"use client";

import {
  CUSTOMER_HISTORY_LABELS,
  CUSTOMER_HISTORY_PAGE_SIZES,
} from "@/constants/labels-customer-history";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { Skeleton } from "@/components/shared/Skeleton";

import { useCustomerHistoryMargins } from "../queries";
import { saleRows } from "../selectors";
import { SALE_COLUMNS } from "./history-columns";
import { HistoryError } from "./HistoryStates";

import type { ReactNode } from "react";

const L = CUSTOMER_HISTORY_LABELS.margins;

/**
 * The margins card (BE `GET /orders/customer-history/{id}/margins`): each SKU's latest sales with the cost at the time and
 * the margin on the price. Mounted only for holders of `sales-customer-history-margins:READ` (Sales Manager, Accountant,
 * Admin; owner decision 16/12/2026) — nobody else sees an empty card. UI-only: Backend phải re-check (403).
 */
export function CustomerHistoryMarginsSection({
  customerId,
  skus,
  skuFilter,
}: {
  customerId: string;
  skus: readonly string[];
  /** The SKU header filter, shared with the last-price table (same URL key). */
  skuFilter: ReactNode;
}) {
  const query = useCustomerHistoryMargins(customerId, skus, true);
  return (
    <DetailSection title={L.title} bare>
      {query.isPending ? (
        <Skeleton className="h-40" />
      ) : query.isError ? (
        <HistoryError
          error={query.error}
          retry={() => void query.refetch()}
          fallback={L.loadError}
        />
      ) : (
        <DataTable
          data={saleRows(query.data)}
          columns={withHeaderFilters(SALE_COLUMNS, { sku: skuFilter })}
          rowKey={(row) => row.key}
          caption={L.caption(saleRows(query.data).length)}
          pageSize={CUSTOMER_HISTORY_PAGE_SIZES[0]}
          pageSizeOptions={CUSTOMER_HISTORY_PAGE_SIZES}
          emptyState={skus.length > 0 ? L.filteredEmpty : L.empty}
        />
      )}
    </DetailSection>
  );
}
