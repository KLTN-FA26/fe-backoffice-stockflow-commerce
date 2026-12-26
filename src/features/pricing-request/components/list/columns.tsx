"use client";

import Link from "next/link";

import { ADMIN_ROUTES, QUOTE_PERMISSIONS } from "@/constants";
import {
  PRICING_REQUEST_LABELS,
  PRICING_REQUEST_SOURCE_LABELS,
} from "@/constants/labels-pricing-request";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import {
  CELL,
  EMPTY_CELL,
  StackText,
  dateCell,
  textCell,
} from "@/components/shared/column-helpers";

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
      key: "status",
      header: C.status,
      className: "whitespace-nowrap",
      cell: (row) => <PricingRequestStatusTag status={row.status} />,
    },
    {
      // The customer with where the goods go under it, and where the request came from: the list fits 1440 px with the
      // status in view (the full address is on the request and in the tooltip).
      key: "customer",
      header: C.customer,
      // A long name is cut with its tooltip, as the address under it: a real customer name never widens the list.
      cell: (row) => (
        <StackText
          main={
            <span title={row.customerName} className="block max-w-48 truncate">
              <CustomerName id={row.customerId} name={row.customerName} code={row.customerCode} />
            </span>
          }
          sub={
            <span title={row.deliveryLabel} className="block max-w-48 truncate">
              {`${PRICING_REQUEST_SOURCE_LABELS[row.source]} · ${row.deliveryLabel}`}
            </span>
          }
        />
      ),
    },
    {
      // The batch count under the cartons, not a column of its own: the list fits 1440 px with real request numbers.
      key: "cartons",
      header: C.cartons,
      align: "right",
      cell: (row) => (
        <span className="inline-flex flex-col items-end">
          <span className={CELL.number}>{row.totalCartons.toLocaleString("vi-VN")}</span>
          <span className={CELL.sub}>{L.batchCount(row.batchCount)}</span>
        </span>
      ),
    },
    textCell<PricingRequestRow>("holder", C.holder, (row) => holderOf(row.status) ?? EMPTY_CELL),
    {
      key: "dueAt",
      header: C.dueAt,
      className: "whitespace-nowrap",
      // The deadline stays beside its tag: how late a request is decides which one goes first.
      cell: (row) =>
        row.overdue ? (
          <span className="inline-flex flex-col items-start gap-0.5">
            {dueCell.cell(row)}
            <OverdueTag />
          </span>
        ) : (
          dueCell.cell(row)
        ),
    },
    {
      key: "quote",
      header: C.quote,
      cell: (row) => {
        if (!row.quoteNumber) return EMPTY_CELL;
        if (!row.quoteId) return <span className={CELL.ref}>{row.quoteNumber}</span>;
        return (
          <PermittedLink
            permission={QUOTE_PERMISSIONS.viewPage}
            href={ADMIN_ROUTES.quotes.detail(row.quoteId)}
            className={`${CELL.code} hover:underline`}
            plainClassName={CELL.ref}
            onClick={(event) => event.stopPropagation()}
          >
            {row.quoteNumber}
          </PermittedLink>
        );
      },
    },
  ];
}
