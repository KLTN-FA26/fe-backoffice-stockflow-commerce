"use client";

import Link from "next/link";

import { Eye } from "lucide-react";

import {
  PRICING_REQUEST_LABELS,
  PRICING_REQUEST_SOURCE_LABELS,
} from "@/constants/labels-pricing-request";
import {
  CELL,
  EMPTY_CELL,
  StackText,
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
): ColumnDef<PricingRequestRow>[] {
  return [
    {
      // A real link, as the orders list's number (open in a new tab, copy the address); the row click still opens it.
      key: "number",
      header: C.number,
      cell: (row) => (
        <Link
          href={hrefOf(row)}
          className={`${CELL.code} hover:underline`}
          onClick={(event) => event.stopPropagation()}
        >
          {requestLabel(row)}
        </Link>
      ),
    },
    {
      // The customer with where the goods go under it, and where the request came from: the list fits 1440 px with the
      // status in view (the full address is on the request and in the tooltip).
      key: "customer",
      header: C.customer,
      cell: (row) => (
        <StackText
          main={row.customerName}
          sub={
            <span title={row.deliveryLabel} className="line-clamp-1 max-w-72 whitespace-normal">
              {`${PRICING_REQUEST_SOURCE_LABELS[row.source]} · ${row.deliveryLabel}`}
            </span>
          }
        />
      ),
    },
    numberCell<PricingRequestRow>("cartons", C.cartons, (row) => row.totalCartons),
    numberCell<PricingRequestRow>("batches", C.batches, (row) => row.batchCount),
    textCell<PricingRequestRow>("holder", C.holder, (row) => holderOf(row.status) ?? EMPTY_CELL),
    {
      key: "dueAt",
      header: C.dueAt,
      className: "whitespace-nowrap",
      cell: (row) => (row.overdue ? <OverdueTag /> : dueCell.cell(row)),
    },
    {
      key: "quote",
      header: C.quote,
      cell: (row) =>
        row.quoteNumber ? <span className={CELL.ref}>{row.quoteNumber}</span> : EMPTY_CELL,
    },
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
