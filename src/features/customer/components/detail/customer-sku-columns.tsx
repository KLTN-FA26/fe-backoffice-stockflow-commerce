"use client";

import Link from "next/link";

import { ADMIN_ROUTES, CUSTOMER_SKU_ACTION_LABELS, VARIANT_PERMISSIONS } from "@/constants";
import { CUSTOMER_DETAIL_LABELS } from "@/constants/labels-customer-detail";
import { customerSkuActions } from "@/lib/domain/customer-sku-lifecycle";
import { formatNumber } from "@/lib/format/number";
import { CUSTOMER_SKU_ACTION_ICONS } from "@/components/backoffice/CustomerSkuTransition";
import { LinePrintFacts } from "@/components/backoffice/LinePrintFacts";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";
import { CELL, EmptyCell, StackText } from "@/components/shared/column-helpers";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { CustomerSkuAction } from "@/lib/domain/customer-sku-lifecycle";
import type { CustomerSku } from "@/lib/references/customer-skus";

const L = CUSTOMER_DETAIL_LABELS.skus;
const C = L.columns;

/** The columns of the customer's SKU table; the "⋯" of a row only for whoever may change a SKU. */
export function customerSkuColumns({
  can,
  busy,
  onAction,
}: {
  can: (code: PermissionCode) => boolean;
  busy: boolean;
  onAction: (sku: CustomerSku, action: CustomerSkuAction) => void;
}): ColumnDef<CustomerSku>[] {
  const columns: ColumnDef<CustomerSku>[] = [
    {
      key: "sku",
      header: C.sku,
      className: "min-w-56 whitespace-normal",
      cell: (row) => (
        <StackText
          main={
            <Link
              href={ADMIN_ROUTES.customerSkus.detail(row.id)}
              className={`${CELL.sku} text-accent-text hover:underline`}
            >
              {row.sku}
            </Link>
          }
          sub={row.name}
        />
      ),
    },
    {
      key: "status",
      header: C.status,
      cell: (row) => <StatusDot domain="sku" status={row.status} size="sm" />,
    },
    {
      key: "source",
      header: C.source,
      cell: (row) =>
        row.sourceSku ? <span className={CELL.ref}>{row.sourceSku}</span> : <EmptyCell />,
    },
    {
      key: "print",
      header: C.print,
      className: "min-w-44 whitespace-normal",
      cell: (row) => (row.print ? <LinePrintFacts print={row.print} /> : <EmptyCell />),
    },
    {
      key: "carton",
      header: C.carton,
      align: "right",
      cell: (row) =>
        row.unitsPerCarton == null ? (
          <span className="text-ink-tertiary">{L.noCarton}</span>
        ) : (
          <span className={CELL.number}>{formatNumber(row.unitsPerCarton)}</span>
        ),
    },
  ];
  if (!can(VARIANT_PERMISSIONS.update) && !can(VARIANT_PERMISSIONS.approve)) return columns;
  return [
    ...columns,
    rowActionsColumn<CustomerSku>((row) => ({
      label: L.rowActions(row.sku),
      actions: customerSkuActions(row.status, can).map((action) => ({
        label: CUSTOMER_SKU_ACTION_LABELS[action],
        icon: CUSTOMER_SKU_ACTION_ICONS[action],
        danger: action === "obsolete",
        disabled: busy,
        onSelect: () => onAction(row, action),
      })),
    })),
  ];
}
