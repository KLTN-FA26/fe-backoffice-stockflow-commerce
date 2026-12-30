"use client";

import { CUSTOMER_HISTORY_LABELS } from "@/constants/labels-customer-history";
import { DataTable } from "@/components/shared/DataTable";

import { useCustomerHistory } from "../queries";
import { LAST_SOLD_COLUMNS } from "./history-columns";
import { HistoryError, HistorySkeleton } from "./HistoryStates";

const L = CUSTOMER_HISTORY_LABELS;
const COLUMNS = LAST_SOLD_COLUMNS.filter((column) => column.key !== "sku");

/**
 * The price one SKU was last sold at to its customer (`sales-customer-history:READ`): the history card's own row, for the
 * page of that SKU. Another salesperson's customer is refused by the BE and says so.
 */
export function SkuLastSold({ customerId, sku }: { customerId: string; sku: string }) {
  const query = useCustomerHistory(customerId, [sku]);
  if (query.isError) return <HistoryError error={query.error} retry={() => void query.refetch()} />;
  if (query.isPending) return <HistorySkeleton />;
  return (
    <DataTable
      label={L.lastSold.title}
      data={query.data.skus}
      columns={COLUMNS}
      rowKey={(row) => row.sku}
      emptyState={L.lastSold.neverSold}
    />
  );
}
