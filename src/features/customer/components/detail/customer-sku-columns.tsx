"use client";

import Link from "next/link";
import { CircleCheck, CircleOff, CirclePause } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { CUSTOMER_DETAIL_LABELS } from "@/constants/labels-customer-detail";
import { formatNumber } from "@/lib/format/number";
import { LinePrintFacts } from "@/components/backoffice/LinePrintFacts";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";
import { CELL, EmptyCell, StackText } from "@/components/shared/column-helpers";

import type { LucideIcon } from "lucide-react";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { CustomerSku, CustomerSkuAction } from "@/lib/references/customer-skus";

const L = CUSTOMER_DETAIL_LABELS.skus;
const C = L.columns;

export const SKU_ACTION_LABEL: Record<CustomerSkuAction, string> = {
  activate: "Kích hoạt",
  block: "Tạm chặn",
  obsolete: "Ngừng dùng",
};
const ACTION_ICON: Record<CustomerSkuAction, LucideIcon> = {
  activate: CircleCheck,
  block: CirclePause,
  obsolete: CircleOff,
};

export interface SkuRights {
  /** `product-variants:UPDATE`: tạm chặn. */
  canBlock: boolean;
  /** `product-variants:APPROVE`: kích hoạt / ngừng dùng. */
  canApprove: boolean;
}

/** What may be done to a customer's SKU, by its status and the viewer's rights (docs 01 §2). UI-only: BE re-checks. */
function skuActions({ status }: CustomerSku, { canBlock, canApprove }: SkuRights) {
  const out: CustomerSkuAction[] = [];
  if (status === "BLOCKED" && canApprove) out.push("activate");
  if (status === "ACTIVE" && canBlock) out.push("block");
  if (status !== "OBSOLETE" && canApprove) out.push("obsolete");
  return out;
}

/** The columns of the customer's SKU table; the "⋯" of a row only for whoever may change a SKU. */
export function customerSkuColumns({
  busy,
  onAction,
  ...rights
}: SkuRights & {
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
              href={ADMIN_ROUTES.products.detail(row.productId)}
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
  if (!rights.canBlock && !rights.canApprove) return columns;
  return [
    ...columns,
    rowActionsColumn<CustomerSku>((row) => ({
      label: L.rowActions(row.sku),
      actions: skuActions(row, rights).map((action) => ({
        label: SKU_ACTION_LABEL[action],
        icon: ACTION_ICON[action],
        danger: action === "obsolete",
        disabled: busy,
        onSelect: () => onAction(row, action),
      })),
    })),
  ];
}
