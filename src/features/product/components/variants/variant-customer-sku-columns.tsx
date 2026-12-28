import Link from "next/link";

import { ADMIN_ROUTES, CUSTOMER_SKU_LABELS as L } from "@/constants";
import { statusLabelVi } from "@/lib/status-map";
import { LinePrintFacts } from "@/components/backoffice/LinePrintFacts";
import { StatusDot } from "@/components/shared/StatusDot";
import { CELL, EmptyCell, StackText } from "@/components/shared/column-helpers";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ProductCustomerSku } from "@/lib/references/customer-skus";

const byText = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? "").localeCompare(b ?? "", "vi");

/**
 * Cột của bảng SKU khách trên trang quy cách. Docs 01 §5.1 (chốt lại 2026-12-04): SKU giữ ACTIVE khi quy cách gốc hay
 * sản phẩm ngừng xuất bản, nhưng không bán được cho tới khi cả hai lại PUBLISHED — cột trạng thái nói rõ.
 */
export function variantCustomerSkuColumns({
  productPublished,
  variantPublished,
}: {
  productPublished: boolean;
  variantPublished: boolean;
}): ColumnDef<ProductCustomerSku>[] {
  const unsellable = !productPublished
    ? L.unsellableProduct
    : !variantPublished
      ? L.unsellableVariant
      : null;
  return [
    {
      key: "sku",
      header: L.colSku,
      className: "min-w-64 whitespace-normal",
      sortable: true,
      compare: (a, b) => byText(a.sku, b.sku),
      cell: (row) => (
        <>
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
          <LinePrintFacts print={row.print} />
        </>
      ),
    },
    {
      key: "status",
      header: L.colStatus,
      className: "min-w-52 whitespace-normal",
      sortable: true,
      compare: (a, b) => byText(statusLabelVi(a.status, "sku"), statusLabelVi(b.status, "sku")),
      cell: (row) => (
        <>
          <StatusDot domain="sku" status={row.status} size="sm" />
          {row.status === "ACTIVE" && unsellable && (
            <span className="text-warning-ink mt-0.5 block text-xs">{unsellable}</span>
          )}
        </>
      ),
    },
    {
      key: "customer",
      header: L.colCustomer,
      className: "min-w-52 whitespace-normal",
      sortable: true,
      compare: (a, b) => byText(a.ownerCustomerName, b.ownerCustomerName),
      cell: (row) =>
        row.ownerCustomerName ? (
          <StackText
            main={<span className={CELL.name}>{row.ownerCustomerName}</span>}
            sub={row.ownerCustomerCode}
          />
        ) : (
          <EmptyCell />
        ),
    },
  ];
}
