import Link from "next/link";
import { Filter } from "lucide-react";

import { ADMIN_ROUTES, PRICING_REQUEST_PERMISSIONS } from "@/constants";
import { COST_SHEET_LABELS } from "@/constants/labels-cost-sheet";
import { MARGIN_LAYER_LABELS } from "@/constants/labels-quote-costing";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";

import { breaksAscending, singleBreakOf } from "../../selectors";
import { CostSheetStateTag, DASH } from "../shared";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { CostSheet } from "../../types";

const L = COST_SHEET_LABELS;
const C = L.col;

/** Layers a sheet's breaks follow, each once ("Khung riêng" when any break has the SKU's own band). */
export const layersOf = (sheet: CostSheet) => [...new Set(sheet.breaks.map((b) => b.band.layer))];

/** One cost per piece; an old per-SKU sheet lists its breaks ("Từ N thùng: cost"), read only. */
function UnitCostCell({ sheet }: { sheet: CostSheet }) {
  const single = singleBreakOf(sheet.breaks);
  if (single) return <span className={CELL.number}>{formatMoney(single.unitCost, "VND")}</span>;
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

/**
 * The floor and the suggested price the server works out from that cost, so "how low can this one go" is answered from
 * the list. An old per-SKU sheet has a pair per break, line for line with its costs.
 */
function BandCell({ sheet }: { sheet: CostSheet }) {
  const single = singleBreakOf(sheet.breaks);
  if (single)
    return (
      <>
        <span className={`${CELL.number} block`}>
          {formatMoney(single.band.floorUnitPrice, "VND")}
        </span>
        <span className={`${CELL.sub} block tabular-nums`}>
          {L.suggestedLine(formatMoney(single.band.suggestedUnitPrice, "VND"))}
        </span>
      </>
    );
  return (
    <ul className="space-y-0.5 text-xs tabular-nums">
      {breaksAscending(sheet.breaks).map((b) => (
        <li key={b.minCartons}>
          {formatMoney(b.band.floorUnitPrice, "VND")} ·{" "}
          {formatMoney(b.band.suggestedUnitPrice, "VND")}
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
      <Link
        href={ADMIN_ROUTES.costSheets.detail(s.id)}
        className={`${CELL.code} block max-w-56 truncate hover:underline`}
        title={s.sku}
        onClick={(event) => event.stopPropagation()}
      >
        {s.sku}
      </Link>
    ),
  },
  { key: "state", header: C.state, cell: (s) => <CostSheetStateTag state={s.state} /> },
  {
    key: "customer",
    header: C.customer,
    cell: (s) => (
      <CustomerName
        id={s.customerId}
        name={s.customerName}
        className={`${CELL.name} line-clamp-2 max-w-40 whitespace-normal`}
      />
    ),
  },
  {
    key: "productType",
    header: C.productType,
    cell: (s) => <span className={CELL.text}>{s.productType?.name ?? DASH}</span>,
  },
  {
    key: "pricingRequest",
    header: C.pricingRequest,
    cell: (s) =>
      s.pricingRequestNumber && s.pricingRequestId ? (
        <PermittedLink
          permission={PRICING_REQUEST_PERMISSIONS.viewPage}
          href={ADMIN_ROUTES.pricingRequests.detail(s.pricingRequestId)}
          className={`${CELL.code} hover:underline`}
          plainClassName={CELL.ref}
          onClick={(event) => event.stopPropagation()}
        >
          {s.pricingRequestNumber}
        </PermittedLink>
      ) : (
        <EmptyCell />
      ),
  },
  { key: "unitCost", header: C.unitCost, align: "right", cell: (s) => <UnitCostCell sheet={s} /> },
  { key: "band", header: C.band, align: "right", cell: (s) => <BandCell sheet={s} /> },
  {
    key: "validUntil",
    header: C.validUntil,
    sortable: true,
    cell: (s) => <span className={CELL.date}>{formatDate(s.validUntil)}</span>,
  },
  {
    key: "layer",
    header: C.layer,
    cell: (s) => (
      <span className={CELL.text}>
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
      <span className={CELL.date} title={formatDateTime(s.enteredAt)}>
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
        label={`Thao tác với ${s.sku}`}
        actions={[{ label: L.filter.filterByCustomer, icon: Filter, onSelect: () => onFilter(s) }]}
      />
    ),
  };
}
