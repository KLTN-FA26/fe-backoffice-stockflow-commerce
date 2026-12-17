import { COST_REQUEST_SOURCE_KIND_LABELS } from "@/constants/labels-quote-costing";
import { Ban, Calculator, Filter, GitCompare, Layers } from "lucide-react";

import { COST_REQUEST_LABELS } from "@/constants/labels-cost-request";
import { formatDateTime } from "@/lib/format/date";
import { RowActionsMenu } from "@/components/shared/RowActionsMenu";
import { StatusTag } from "@/components/shared/StatusTag";

import { cartonsText, sourceLines } from "../../selectors";
import { CostRequestStatusTag, DASH, MONO, NOTE } from "../shared";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { CostRequestAction } from "../../lifecycle";
import type { CostRequest } from "../../types";

const L = COST_REQUEST_LABELS;
const C = L.col;

export const COST_REQUEST_COLUMNS: ColumnDef<CostRequest>[] = [
  {
    key: "sku",
    header: C.sku,
    sortable: true,
    cell: (r) => (
      <span className="block space-y-0.5">
        <span className={`${MONO} block`}>{r.sku}</span>
        {r.revisionOf && <StatusTag tone="warning">{L.revisionOf(r.revisionOf.sku)}</StatusTag>}
      </span>
    ),
  },
  { key: "customer", header: C.customer, cell: (r) => <span>{r.customerName ?? DASH}</span> },
  {
    key: "cartons",
    header: C.cartons,
    cell: (r) => (
      <span className="block text-xs tabular-nums">
        {cartonsText(r.cartons)} {L.cartonsUnit}
        {r.status === "OPEN" &&
          r.missingCartons.length > 0 &&
          r.missingCartons.length < r.cartons.length && (
            <span className={`${NOTE} block`}>{L.missing(cartonsText(r.missingCartons))}</span>
          )}
      </span>
    ),
  },
  {
    key: "sources",
    header: C.sources,
    cell: (r) => (
      <ul className="space-y-0.5 text-xs">
        {sourceLines(r.sources).map(({ key, source: s, count }) => (
          <li key={key} className={s.withdrawnAt ? "text-ink-tertiary line-through" : undefined}>
            {COST_REQUEST_SOURCE_KIND_LABELS[s.kind]}
            {s.requestedByName ? ` · ${L.sourceBy(s.requestedByName)}` : ""}
            {s.cartons.length > 0 ? ` · ${L.sourceCartons(cartonsText(s.cartons))}` : ""}
            {` · ${formatDateTime(s.requestedAt)}`}
            {count > 1 ? ` ${L.sourceTimes(count)}` : ""}
          </li>
        ))}
      </ul>
    ),
  },
  {
    key: "dueAt",
    header: C.dueAt,
    sortable: true,
    cell: (r) => (
      <span className="flex flex-wrap items-center gap-1.5 tabular-nums">
        {formatDateTime(r.dueAt)}
        {r.overdue && <StatusTag tone="danger">{L.overdue}</StatusTag>}
      </span>
    ),
  },
  { key: "status", header: C.status, cell: (r) => <CostRequestStatusTag status={r.status} /> },
];

export interface RequestRowHandlers {
  actionsOf: (r: CostRequest) => CostRequestAction[];
  onEnter: (r: CostRequest) => void;
  onEnterAll: (r: CostRequest) => void;
  onCompare: (r: CostRequest) => void;
  onCancel: (r: CostRequest) => void;
  onFilterCustomer?: (r: CostRequest) => void;
}

export function requestActionColumn(h: RequestRowHandlers): ColumnDef<CostRequest> {
  const A = L.actions;
  return {
    key: "actions",
    header: L.col.actions,
    align: "right",
    className: "w-20",
    cell: (r) => {
      const allowed = h.actionsOf(r);
      const items: RowAction[] = [];
      if (allowed.includes("enter"))
        items.push({ label: A.enter, icon: Calculator, onSelect: () => h.onEnter(r) });
      if (allowed.includes("enterAll"))
        items.push({ label: A.enterAll, icon: Layers, onSelect: () => h.onEnterAll(r) });
      if (allowed.includes("compare"))
        items.push({ label: A.compare, icon: GitCompare, onSelect: () => h.onCompare(r) });
      if (h.onFilterCustomer)
        items.push({
          label: A.filterByCustomer,
          icon: Filter,
          onSelect: () => h.onFilterCustomer?.(r),
        });
      if (allowed.includes("cancel"))
        items.push({ label: A.cancel, icon: Ban, danger: true, onSelect: () => h.onCancel(r) });
      return <RowActionsMenu label={`Thao tác — ${r.sku}`} actions={items} />;
    },
  };
}
