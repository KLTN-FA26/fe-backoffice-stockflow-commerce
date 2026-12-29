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
import { LastSoldTable } from "./LastSoldTable";

import type { ReactNode } from "react";
import type { LastSoldSku } from "../types";

const L = CUSTOMER_HISTORY_LABELS;

/**
 * Each sale's price beside the cost it was sold at and its margin (BE `GET /orders/customer-history/{id}/margins`): one
 * table in place of the last prices, which would say the same sale twice. Mounted only for holders of
 * `sales-customer-history-margins:READ` (Sales Manager, Accountant, Admin; owner decision 16/12/2026). UI-only: Backend
 * phải re-check (403). When the costs cannot be read the last prices still show.
 */
export function SalesWithCostSection({
  customerId,
  skus,
  lastSold,
  lastSoldSettled,
  skuFilter,
}: {
  customerId: string;
  skus: readonly string[];
  lastSold: LastSoldSku[];
  /** False while `lastSold` still answers the SKUs asked before. */
  lastSoldSettled: boolean;
  skuFilter: ReactNode;
}) {
  const query = useCustomerHistoryMargins(customerId, skus, true);
  if (query.isPending)
    return (
      <DetailSection title={L.lastSold.title} bare>
        <Skeleton className="h-40" />
      </DetailSection>
    );
  if (query.isError)
    return (
      <DetailSection title={L.lastSold.title} bare>
        <div className="space-y-3">
          <HistoryError
            error={query.error}
            retry={() => void query.refetch()}
            fallback={L.sales.loadError}
          />
          <LastSoldTable rows={lastSold} skuFilter={skuFilter} />
        </div>
      </DetailSection>
    );
  // While one answer is for the SKUs asked before, pairing the two would say "no cost kept" of a cost still loading.
  const settled = lastSoldSettled && !query.isPlaceholderData;
  const rows = saleRows(query.data, settled ? lastSold : []);
  return (
    <DetailSection title={L.lastSold.title} bare>
      <DataTable
        data={rows}
        columns={withHeaderFilters(SALE_COLUMNS, { sku: skuFilter })}
        rowKey={(row) => row.key}
        caption={L.sales.caption(rows.filter((row) => row.unitPrice != null).length)}
        pageSize={CUSTOMER_HISTORY_PAGE_SIZES[0]}
        pageSizeOptions={CUSTOMER_HISTORY_PAGE_SIZES}
        emptyState={L.empty}
      />
    </DetailSection>
  );
}
