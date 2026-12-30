"use client";

import Link from "next/link";
import { Eye } from "lucide-react";

import {
  ADMIN_ROUTES,
  CUSTOMER_SKU_ACTION_LABELS,
  CUSTOMER_SKU_COLUMNS as C,
  CUSTOMER_SKU_PAGE_LABELS as L,
  PRODUCT_PERMISSIONS,
} from "@/constants";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { cn } from "@/lib/utils";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { CUSTOMER_SKU_ACTION_ICONS } from "@/components/backoffice/CustomerSkuTransition";
import { LinePrintFacts } from "@/components/backoffice/LinePrintFacts";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";

import { allowedCustomerSkuActions } from "../../lifecycle";
import { unsellableReason } from "../../selectors";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { CustomerSkuAction } from "@/lib/domain/customer-sku-lifecycle";
import type { CustomerSkuItem } from "../../types";

const H = L.columns;
const LINK = "text-accent-text hover:underline";
const stop = (event: { stopPropagation: () => void }) => event.stopPropagation();

/**
 * Cột của danh sách SKU khách. Khách, sản phẩm, quy cách gốc chỉ là link với người mở được trang đó (Điều phối đọc SKU
 * nhưng không mở được khách và sản phẩm). Cột khách không sắp xếp được: tên khách nằm ở module khác của máy chủ.
 */
export function customerSkuListColumns({
  can,
  busy,
  onAction,
}: {
  can: (code: PermissionCode) => boolean;
  busy: boolean;
  onAction: (sku: CustomerSkuItem, action: CustomerSkuAction) => void;
}): ColumnDef<CustomerSkuItem>[] {
  return [
    {
      key: C.SKU,
      header: H.sku,
      className: "min-w-56 whitespace-normal",
      sortable: true,
      cell: (row) => (
        <>
          <Link
            href={ADMIN_ROUTES.customerSkus.detail(row.id)}
            className={`${CELL.code} hover:underline`}
            onClick={stop}
          >
            {row.sku}
          </Link>
          <LinePrintFacts print={row.print} />
        </>
      ),
    },
    {
      key: C.NAME,
      header: H.name,
      className: "min-w-52 whitespace-normal",
      sortable: true,
      cell: (row) => <span className={CELL.name}>{row.name}</span>,
    },
    {
      key: C.CUSTOMER,
      header: H.customer,
      className: "min-w-48 whitespace-normal",
      cell: (row) => (
        <CustomerName
          id={row.ownerCustomerId}
          name={row.ownerCustomerName}
          code={row.ownerCustomerCode}
          className={CELL.text}
        />
      ),
    },
    {
      key: C.STATUS,
      header: H.status,
      className: "min-w-44 whitespace-normal",
      sortable: true,
      cell: (row) => {
        const reason = unsellableReason(row);
        return (
          <>
            <StatusDot domain="sku" status={row.status} size="sm" withIcon />
            {reason && <span className="text-warning-ink mt-0.5 block text-xs">{reason}</span>}
          </>
        );
      },
    },
    {
      key: C.PRODUCT,
      header: H.productName,
      className: "min-w-48 whitespace-normal",
      sortable: true,
      cell: (row) =>
        row.productName ? (
          <PermittedLink
            permission={PRODUCT_PERMISSIONS.viewPage}
            href={ADMIN_ROUTES.products.detail(row.productId)}
            className={cn(CELL.text, LINK)}
            plainClassName={CELL.text}
            onClick={stop}
          >
            {row.productName}
          </PermittedLink>
        ) : (
          <EmptyCell />
        ),
    },
    {
      key: C.SOURCE,
      header: H.sourceSku,
      className: "min-w-40",
      sortable: true,
      cell: (row) =>
        row.sourceSku && row.sourceVariantId ? (
          <PermittedLink
            permission={PRODUCT_PERMISSIONS.viewPage}
            href={ADMIN_ROUTES.variant(row.sourceVariantId)}
            className={cn(CELL.ref, LINK)}
            plainClassName={CELL.ref}
            onClick={stop}
          >
            {row.sourceSku}
          </PermittedLink>
        ) : (
          <EmptyCell />
        ),
    },
    {
      key: C.CREATED_AT,
      header: H.createdAt,
      sortable: true,
      cell: (row) => (
        <span className={CELL.date} title={formatDateTime(row.createdAt)}>
          {formatDate(row.createdAt)}
        </span>
      ),
    },
    rowActionsColumn<CustomerSkuItem>((row) => ({
      label: L.rowActions(row.sku),
      actions: [
        { label: L.viewDetail, icon: Eye, href: ADMIN_ROUTES.customerSkus.detail(row.id) },
        ...allowedCustomerSkuActions(row, can).map(({ action, locked }) => ({
          label: CUSTOMER_SKU_ACTION_LABELS[action],
          icon: CUSTOMER_SKU_ACTION_ICONS[action],
          danger: action === "obsolete",
          disabled: busy || locked,
          hint: locked ? L.activateBlocked : undefined,
          onSelect: () => onAction(row, action),
        })),
      ],
    })),
  ];
}
