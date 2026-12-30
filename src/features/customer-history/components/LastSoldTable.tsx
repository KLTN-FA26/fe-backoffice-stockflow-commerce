"use client";

import {
  CUSTOMER_HISTORY_LABELS,
  CUSTOMER_HISTORY_PAGE_SIZES,
} from "@/constants/labels-customer-history";
import { withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";

import { LAST_SOLD_COLUMNS } from "./history-columns";

import type { ReactNode } from "react";
import type { LastSoldSku } from "../types";

const L = CUSTOMER_HISTORY_LABELS;

/** The price each SKU was last sold at, without its cost: all a reader without the margins right may see. */
export function LastSoldTable({ rows, skuFilter }: { rows: LastSoldSku[]; skuFilter: ReactNode }) {
  return (
    <DataTable
      data={rows}
      columns={withHeaderFilters(LAST_SOLD_COLUMNS, { sku: skuFilter })}
      rowKey={(row) => row.sku}
      caption={L.lastSold.caption(rows.length)}
      pageSize={CUSTOMER_HISTORY_PAGE_SIZES[0]}
      pageSizeOptions={CUSTOMER_HISTORY_PAGE_SIZES}
      emptyState={L.empty}
    />
  );
}
