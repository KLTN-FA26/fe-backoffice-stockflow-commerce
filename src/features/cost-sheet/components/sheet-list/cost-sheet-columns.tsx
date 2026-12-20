import { MARGIN_LAYER_LABELS } from "@/constants/labels-quote-costing";
import { Filter } from "lucide-react";

import { COST_SHEET_LABELS } from "@/constants/labels-cost-sheet";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";

import { breaksAscending, singleBreakOf } from "../../selectors";
import { CostSheetStateTag, DASH, MONO } from "../shared";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { CostSheet } from "../../types";

const L = COST_SHEET_LABELS;
const C = L.col;

/** Layers a sheet's breaks follow, each once ("Khung riêng" when any break has the SKU's own band). */
export const layersOf = (sheet: CostSheet) => [...new Set(sheet.breaks.map((b) => b.band.layer))];

/** One cost per piece; an old per-SKU sheet lists its breaks ("Từ N thùng: cost"), read only. */
function UnitCostCell({ sheet }: { sheet: CostSheet }) {
  const single = singleBreakOf(sheet.breaks);
  if (single) return <span className="tabular-nums">{formatMoney(single.unitCost, "VND")}</span>;
  return (
    <ul className="space-y-0.5 text-xs tabular-nums">
      {breaksAscending(sheet.breaks).map((b) => (
        <li key={b.minCartons}>
          {L.breakLine(formatNumber(b.minCartons))}: {formatMoney(b.unitCost, "VND")}
        </li>
      ))}
    </ul>
  );
}

export const COST_SHEET_COLUMNS: ColumnDef<CostSheet>[] = [
  {
    key: "sku",
    header: C.sku,
    sortable: true,
    cell: (s) => (
      // Two lines, broken anywhere, rather than cut: the whole SKU stays readable and the list fits 1440 px.
      <span
        className={`${MONO} line-clamp-2 block max-w-32 break-all whitespace-normal`}
        title={s.sku}
      >
        {s.sku}
      </span>
    ),
  },
  {
    key: "customer",
    header: C.customer,
    cell: (s) => (
      <span className="line-clamp-2 block max-w-40 whitespace-normal">
        {s.customerName ?? DASH}
      </span>
    ),
  },
  {
    key: "productType",
    header: C.productType,
    cell: (s) => <span className="text-ink-secondary">{s.productType?.name ?? DASH}</span>,
  },
  {
    key: "pricingRequest",
    header: C.pricingRequest,
    cell: (s) => <span className={MONO}>{s.pricingRequestNumber ?? DASH}</span>,
  },
  { key: "unitCost", header: C.unitCost, align: "right", cell: (s) => <UnitCostCell sheet={s} /> },
  {
    key: "validUntil",
    header: C.validUntil,
    sortable: true,
    cell: (s) => <span className="tabular-nums">{formatDate(s.validUntil)}</span>,
  },
  { key: "state", header: C.state, cell: (s) => <CostSheetStateTag state={s.state} /> },
  {
    key: "layer",
    header: C.layer,
    cell: (s) => (
      <span className="text-ink-secondary">
        {layersOf(s)
          .map((layer) => MARGIN_LAYER_LABELS[layer])
          .join(", ")}
      </span>
    ),
  },
  {
    key: "enteredAt",
    header: C.enteredAt,
    sortable: true,
    cell: (s) => (
      <span className="text-ink-secondary tabular-nums" title={formatDateTime(s.enteredAt)}>
        {formatDate(s.enteredAt)}
      </span>
    ),
  },
];

/**
 * Row menu of a reader who cannot open the customer directory (`GET /customers` answers 403 to the Accountant): filter
 * the list by this row's customer. Every other action is on the sheet's page.
 */
export function customerFilterColumn(onFilter: (sheet: CostSheet) => void): ColumnDef<CostSheet> {
  return {
    key: "actions",
    header: L.col.actions,
    align: "right",
    className: "w-20",
    cell: (s) => (
      <RowActionsMenu
        label={`Thao tác — ${s.sku}`}
        actions={[{ label: L.filter.filterByCustomer, icon: Filter, onSelect: () => onFilter(s) }]}
      />
    ),
  };
}
