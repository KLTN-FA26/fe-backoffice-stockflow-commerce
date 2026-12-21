"use client";

import Link from "next/link";
import { Eye } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { PRICING_REQUEST_LABELS } from "@/constants/labels-pricing-request";
import { QUOTE_REQUEST_HOLDER_ROLE_LABELS } from "@/constants/labels-quote-costing";
import { PRICING_WAITS_LABELS as L } from "@/constants/labels-sales-work-home";

import { formatDateTime, formatDuration } from "@/lib/format/date";

import { CELL, StackText, ToneDot, dateCell } from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { SalesPricingWait } from "../../types";

const numberOf = (row: SalesPricingWait) =>
  PRICING_REQUEST_LABELS.revision(row.requestNumber, row.revisionNo);
const hrefOf = (row: SalesPricingWait) => ADMIN_ROUTES.pricingRequests.detail(row.pricingRequestId);

/** Cột của khối yêu cầu đang chờ; "chờ N" tính theo `asOf` của BE. */
export function pricingWaitColumns(asOf: string): ColumnDef<SalesPricingWait>[] {
  return [
    {
      key: "number",
      header: L.col.number,
      cell: (row) => (
        <Link
          href={hrefOf(row)}
          aria-label={L.openRow(numberOf(row))}
          className={`${CELL.code} hover:underline`}
          onClick={(event) => event.stopPropagation()}
        >
          {numberOf(row)}
        </Link>
      ),
    },
    {
      key: "customer",
      header: L.col.customer,
      cell: (row) => (
        <StackText
          main={
            <span title={row.customerName} className="block max-w-64 truncate">
              {row.customerName}
            </span>
          }
          sub={row.customerCode ?? undefined}
        />
      ),
    },
    {
      // Bước giữ theo vai trò (assignee hiện luôn null); BE giao cho một người thì hiện thêm tên người đó
      key: "holder",
      header: L.col.holder,
      cell: (row) => (
        <StackText
          main={QUOTE_REQUEST_HOLDER_ROLE_LABELS[row.holderRole]}
          sub={row.assigneeName ?? undefined}
        />
      ),
    },
    {
      key: "since",
      header: L.col.since,
      cell: (row) => (
        <StackText
          main={<span className="tabular-nums">{formatDateTime(row.waitingSince)}</span>}
          sub={L.waitedFor(
            formatDuration(new Date(asOf).getTime() - new Date(row.waitingSince).getTime()),
          )}
        />
      ),
    },
    dateCell<SalesPricingWait>("dueAt", L.col.dueAt, (row) => row.dueAt, { withTime: true }),
    {
      key: "state",
      header: L.col.state,
      cell: (row) =>
        row.overdue ? (
          <ToneDot tone="danger" label={L.overdue} />
        ) : (
          <ToneDot tone="muted" label={L.onTime} />
        ),
    },
    rowActionsColumn<SalesPricingWait>((row) => ({
      label: L.openRow(numberOf(row)),
      actions: [{ label: L.view, icon: Eye, href: hrefOf(row) }],
    })),
  ];
}
