"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { ADMIN_ROUTES } from "@/constants";
import { COST_SHEET_LABELS } from "@/constants/labels-cost-sheet";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { cn } from "@/lib/utils";
import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";
import { CELL } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { PanelState } from "@/components/shared/PanelState";

import { useSheetsOfSku } from "../queries";
import { COST_SHEET_COLUMNS } from "./sheet-list/cost-sheet-columns";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { CostSheet } from "../types";

const L = COST_SHEET_LABELS;
const PAGE_SIZE = 10;
/** Of one SKU, so neither the SKU nor its customer or product type; the day entered comes first and opens the sheet. */
const SHARED = ["state", "pricingRequest", "unitCost", "band", "validUntil"];
const COLUMNS: ColumnDef<CostSheet>[] = [
  {
    key: "enteredAt",
    header: L.col.enteredAt,
    cell: (sheet) => (
      <Link
        href={ADMIN_ROUTES.costSheets.detail(sheet.id)}
        className={cn(CELL.date, "text-accent-text hover:underline")}
        title={formatDateTime(sheet.enteredAt)}
        onClick={(event) => event.stopPropagation()}
      >
        {formatDate(sheet.enteredAt)}
      </Link>
    ),
  },
  // The BE gives a SKU's sheets newest first; sorting belongs to the list page
  ...COST_SHEET_COLUMNS.filter((column) => SHARED.includes(column.key)).map((column) => ({
    ...column,
    sortable: false,
  })),
];

/** Every cost sheet of one customer SKU, newest first (`GET /customer-skus/{sku}/cost-sheets`, `sales-cost-sheets:READ`). */
export function SkuCostSheets({ sku }: { sku: string }) {
  const router = useRouter();
  const query = useSheetsOfSku(sku, true);
  if (!query.data)
    return (
      <PanelState
        pending={query.isPending}
        failed={query.isError && L.ofSku.loadError}
        empty={false}
        onRetry={() => void query.refetch()}
      />
    );
  return (
    <DataTable
      label={L.ofSku.label}
      data={query.data}
      columns={COLUMNS}
      rowKey={(sheet) => sheet.id}
      pageSize={PAGE_SIZE}
      onRowClick={(sheet) => router.push(ADMIN_ROUTES.costSheets.detail(sheet.id))}
      emptyState={<EmptyState className={IN_TABLE_EMPTY_CLASS} title={L.ofSku.empty} />}
    />
  );
}
