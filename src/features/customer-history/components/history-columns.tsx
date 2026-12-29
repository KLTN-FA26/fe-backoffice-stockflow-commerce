"use client";

import { cn } from "cn";

import { ORDER_PERMISSIONS } from "@/constants";
import { CUSTOMER_HISTORY_LABELS } from "@/constants/labels-customer-history";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatRatePercent } from "@/lib/format/number";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CELL } from "@/components/shared/column-helpers";

import { orderSearchHref } from "../selectors";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { SaleRow } from "../selectors";
import type { LastSoldSku } from "../types";

const MONO = "font-[family-name:var(--font-mono)] text-[0.8125rem] tabular-nums";
const LINK = `text-accent-text font-medium hover:underline ${MONO}`;
const DASH = <span className="text-ink-tertiary">—</span>;

/** An order number linked to the order list searched by it (only for who may open that page, AUTH-8). */
function OrderLink({ orderNumber }: { orderNumber: string }) {
  return (
    <PermittedLink
      permission={ORDER_PERMISSIONS.viewPage}
      href={orderSearchHref(orderNumber)}
      className={LINK}
      plainClassName={MONO}
    >
      {orderNumber}
    </PermittedLink>
  );
}

const S = CUSTOMER_HISTORY_LABELS.lastSold;

export const LAST_SOLD_COLUMNS: ColumnDef<LastSoldSku>[] = [
  {
    key: "sku",
    header: S.sku,
    className: "min-w-40",
    cell: (row) => <span className={CELL.sku}>{row.sku}</span>,
  },
  {
    key: "unitPrice",
    header: S.unitPrice,
    align: "right",
    className: "min-w-32",
    cell: (row) =>
      row.lastSoldUnitPrice != null ? (
        <span className={CELL.number}>{formatMoney(row.lastSoldUnitPrice, "VND")}</span>
      ) : (
        <span className="text-ink-tertiary text-[0.8125rem]">{S.neverSold}</span>
      ),
  },
  {
    key: "soldOn",
    header: S.soldOn,
    cell: (row) =>
      row.lastSoldOn ? <span className={CELL.date}>{formatDate(row.lastSoldOn)}</span> : DASH,
  },
  {
    key: "order",
    header: S.order,
    cell: (row) => (row.lastOrderNumber ? <OrderLink orderNumber={row.lastOrderNumber} /> : DASH),
  },
];

const M = CUSTOMER_HISTORY_LABELS.sales;

export const SALE_COLUMNS: ColumnDef<SaleRow>[] = [
  {
    key: "sku",
    header: S.sku,
    className: "min-w-40",
    cell: (row) => <span className={CELL.sku}>{row.sku}</span>,
  },
  {
    key: "order",
    header: S.order,
    cell: (row) => (row.orderNumber ? <OrderLink orderNumber={row.orderNumber} /> : DASH),
  },
  {
    key: "soldOn",
    header: S.soldOn,
    cell: (row) =>
      row.soldOn ? <span className={CELL.date}>{formatDate(row.soldOn)}</span> : DASH,
  },
  {
    key: "unitPrice",
    header: M.unitPrice,
    align: "right",
    cell: (row) =>
      row.unitPrice != null ? (
        <span className={CELL.number}>{formatMoney(row.unitPrice, "VND")}</span>
      ) : (
        <span className="text-ink-tertiary text-[0.8125rem]">{S.neverSold}</span>
      ),
  },
  {
    key: "cost",
    header: M.cost,
    align: "right",
    cell: (row) =>
      row.costAtTheTime != null ? (
        <span className={CELL.number}>{formatMoney(row.costAtTheTime, "VND")}</span>
      ) : row.unitPrice == null ? (
        DASH
      ) : (
        <span className="text-ink-tertiary text-[0.8125rem]">{M.noCost}</span>
      ),
  },
  {
    key: "margin",
    header: M.margin,
    align: "right",
    // BE `marginOnPrice`: (price - cost) / price in percent, two decimals; null without a cost.
    cell: (row) =>
      row.marginOnPrice != null ? (
        <span className={cn(CELL.number, row.marginOnPrice < 0 && "text-danger")}>
          {formatRatePercent(row.marginOnPrice)}
        </span>
      ) : (
        DASH
      ),
  },
];
