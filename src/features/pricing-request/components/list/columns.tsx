"use client";

import { Eye } from "lucide-react";

import {
  PRICING_REQUEST_LABELS,
  PRICING_REQUEST_SOURCE_LABELS,
} from "@/constants/labels-pricing-request";
import {
  CELL,
  EMPTY_CELL,
  codeCell,
  dateCell,
  numberCell,
  textCell,
} from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { holderOf, requestLabel } from "../../selectors";
import { OverdueTag, PricingRequestStatusTag } from "../PricingRequestTags";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PricingRequestRow } from "../../types";

const L = PRICING_REQUEST_LABELS;
const C = L.col;
const dueCell = dateCell<PricingRequestRow>("dueAt", C.dueAt, (row) => row.dueAt, {
  withTime: true,
});

/** Columns of the list; `hrefOf` is the screen a row opens (Sales' detail, or the coordinator's confirmation). */
export function buildPricingRequestColumns(
  hrefOf: (row: PricingRequestRow) => string,
  onOpen: (row: PricingRequestRow) => void,
): ColumnDef<PricingRequestRow>[] {
  return [
    codeCell<PricingRequestRow>("number", C.number, requestLabel, { onClick: onOpen }),
    textCell<PricingRequestRow>("customer", C.customer, (row) => row.customerName),
    textCell<PricingRequestRow>(
      "source",
      C.source,
      (row) => PRICING_REQUEST_SOURCE_LABELS[row.source],
    ),
    numberCell<PricingRequestRow>("cartons", C.cartons, (row) => row.totalCartons),
    numberCell<PricingRequestRow>("batches", C.batches, (row) => row.batchCount),
    {
      key: "delivery",
      header: C.delivery,
      // One line, cut at a column's width: the full address is on the request and in the tooltip.
      cell: (row) => (
        <span title={row.deliveryLabel} className={`${CELL.text} line-clamp-1 max-w-72`}>
          {row.deliveryLabel}
        </span>
      ),
    },
    textCell<PricingRequestRow>("holder", C.holder, (row) => holderOf(row.status) ?? EMPTY_CELL),
    {
      key: "dueAt",
      header: C.dueAt,
      className: "whitespace-nowrap",
      cell: (row) => (row.overdue ? <OverdueTag /> : dueCell.cell(row)),
    },
    textCell<PricingRequestRow>("quote", C.quote, (row) => row.quoteNumber ?? EMPTY_CELL),
    {
      key: "status",
      header: C.status,
      className: "whitespace-nowrap",
      cell: (row) => <PricingRequestStatusTag status={row.status} />,
    },
    rowActionsColumn<PricingRequestRow>(
      (row) => ({
        label: `${L.actions.more} ${requestLabel(row)}`,
        actions: [{ label: L.actions.view, icon: Eye, href: hrefOf(row) }],
      }),
      "actions",
    ),
  ];
}
