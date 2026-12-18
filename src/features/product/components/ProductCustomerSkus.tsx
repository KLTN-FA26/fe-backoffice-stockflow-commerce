"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ExternalLink, Package } from "lucide-react";
import { parseAsInteger, parseAsString, useQueryState } from "nuqs";

import { ADMIN_ROUTES, PRODUCT_STATUS, UI_LABELS, VARIANT_STATUS } from "@/constants";
import { formatNumber } from "@/lib/format/number";
import { useProductCustomerSkus } from "@/lib/references/customer-skus";
import { LinePrintFacts } from "@/components/backoffice/LinePrintFacts";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { HeaderOptionFilter, withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";

import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { ProductCustomerSku } from "@/lib/references/customer-skus";
import type { ProductStatus, Variant } from "@/features/product";

const NOTE = "text-ink-tertiary block text-xs";
const MONO = "font-[family-name:var(--font-mono)] text-[0.8125rem]";
const DEFAULT_SIZE = 20;
const ERROR_COPY: LoadErrorCopy = {
  pageTitle: "SKU khách",
  notFoundTitle: "Không tìm thấy sản phẩm hoặc quy cách",
  notFoundDescription: "Sản phẩm hoặc quy cách gốc đang lọc không còn — bỏ lọc rồi thử lại.",
  forbiddenDescription: "Bạn không có quyền xem SKU riêng của khách.",
  noReadDescription: "Cần quyền xem biến thể sản phẩm để xem SKU riêng của khách.",
};

type SourceVariant = Pick<Variant, "variantId" | "sku" | "status">;

/**
 * SKU riêng của mọi khách vẽ trên sản phẩm (BE #492 `GET /products/{id}/customer-skus`, `product-variants:READ`): xem
 * khách nào có hàng in trên phôi nào trước khi ngừng xuất bản quy cách hoặc ngừng kinh doanh sản phẩm. Lọc theo quy
 * cách gốc là tham số BE (`variantId`); trang và lọc trên URL (`cs*`). SKU còn ACTIVE chỉ bán được khi quy cách gốc và
 * sản phẩm cùng PUBLISHED (docs 01 §5.1, chốt lại 2026-12-04; BE `VARIANT_NOT_PUBLISHED` / `PRODUCT_NOT_PUBLISHED`) —
 * bảng nói rõ ở cột trạng thái.
 */
export function ProductCustomerSkus({
  productId,
  variants,
  canRead,
  productStatus,
}: {
  productId: string;
  /** Quy cách của sản phẩm — tên SKU và trạng thái quy cách gốc của từng dòng. */
  variants: readonly SourceVariant[];
  canRead: boolean;
  /** Trạng thái sản phẩm — SKU riêng chỉ bán được khi sản phẩm PUBLISHED. Vắng = không xét. */
  productStatus?: ProductStatus;
}) {
  const [variantId, setVariantId] = useQueryState("csVariant", parseAsString);
  const [page, setPage] = useQueryState("csPage", parseAsInteger.withDefault(0));
  const [size, setSize] = useQueryState("csSize", parseAsInteger.withDefault(DEFAULT_SIZE));
  const query = useProductCustomerSkus(productId, { variantId, page, size }, canRead);

  const sourceById = useMemo(() => new Map(variants.map((v) => [v.variantId, v])), [variants]);
  const columns = useMemo(
    () =>
      withHeaderFilters(customerSkuColumns(sourceById, productStatus), {
        source: (
          <HeaderOptionFilter
            label="Quy cách gốc"
            value={variantId}
            options={variants.map((v) => ({ value: v.variantId, label: v.sku }))}
            onChange={(next) => {
              void setVariantId(next);
              void setPage(null);
            }}
            searchPlaceholder="Tìm quy cách…"
            emptyLabel="Không có quy cách"
          />
        ),
      }),
    [sourceById, productStatus, variants, variantId, setVariantId, setPage],
  );

  return (
    <ServerTableBody
      query={query}
      canRead={canRead}
      columns={columns}
      rowKey={(row) => row.id}
      noun="SKU khách"
      errorCopy={ERROR_COPY}
      hasFilters={variantId !== null}
      onClearFilters={() => {
        void setVariantId(null);
        void setPage(null);
      }}
      empty={{
        icon: <Package className="size-5" />,
        title: "Chưa có SKU riêng của khách",
        description:
          "SKU riêng sinh tự động khi thiết kế của khách vẽ trên sản phẩm này được duyệt.",
      }}
      pageSize={size}
      onPageChange={(next) => void setPage(next === 0 ? null : next)}
      onPageSizeChange={(next) => {
        void setSize(next === DEFAULT_SIZE ? null : next);
        void setPage(null);
      }}
      emptyInTable
      stickyHeader
    />
  );
}

function customerSkuColumns(
  sourceById: ReadonlyMap<string, SourceVariant>,
  productStatus: ProductStatus | undefined,
): ColumnDef<ProductCustomerSku>[] {
  const productBlocked = productStatus !== undefined && productStatus !== PRODUCT_STATUS.PUBLISHED;
  return [
    {
      key: "sku",
      header: "SKU riêng",
      className: "min-w-56",
      cell: (row) => (
        <>
          <span className={`text-ink-primary block ${MONO}`}>{row.sku}</span>
          <span className="text-ink-secondary block text-xs">{row.name}</span>
          <LinePrintFacts print={row.print} />
        </>
      ),
    },
    {
      key: "owner",
      header: "Khách hàng",
      className: "min-w-48",
      cell: (row) => (
        <>
          <Link
            href={ADMIN_ROUTES.customers.detail(row.ownerCustomerId)}
            className="text-accent-text hover:underline"
          >
            {row.ownerCustomerName ?? "Khách hàng"}
          </Link>
          {row.ownerCustomerCode && (
            <span className={`${NOTE} ${MONO}`}>{row.ownerCustomerCode}</span>
          )}
        </>
      ),
    },
    {
      key: "source",
      header: "Quy cách gốc",
      className: "min-w-44",
      cell: (row) => {
        const source = row.sourceVariantId ? sourceById.get(row.sourceVariantId) : undefined;
        return <span className={MONO}>{row.sourceSku ?? source?.sku ?? "—"}</span>;
      },
    },
    {
      key: "carton",
      header: "Cái / thùng",
      align: "right",
      className: "min-w-28",
      cell: (row) =>
        row.unitsPerCarton == null ? (
          <span className="text-ink-tertiary">Chưa khai thùng</span>
        ) : (
          <span className="tabular-nums">{formatNumber(row.unitsPerCarton)}</span>
        ),
    },
    {
      key: "status",
      header: "Trạng thái",
      className: "min-w-52",
      cell: (row) => {
        const source = row.sourceVariantId ? sourceById.get(row.sourceVariantId) : undefined;
        const variantBlocked = source !== undefined && source.status !== VARIANT_STATUS.PUBLISHED;
        const blocked = row.status === "ACTIVE" && (productBlocked || variantBlocked);
        return (
          <>
            <StatusDot domain="sku" status={row.status} size="sm" />
            {/* Docs 01 §5.1 (chốt lại 2026-12-04): SKU giữ ACTIVE; xuất bản lại sản phẩm / quy cách gốc là bán lại được */}
            {blocked && (
              <span className="text-warning-ink mt-0.5 block text-xs">
                {productBlocked
                  ? UI_LABELS.product.variants.customerSkuUnsellableProduct
                  : UI_LABELS.product.variants.customerSkuUnsellableVariant}
              </span>
            )}
          </>
        );
      },
    },
    rowActionsColumn((row) => ({
      label: `Thao tác — ${row.sku}`,
      actions: [
        {
          label: "Xem khách hàng",
          icon: ExternalLink,
          href: ADMIN_ROUTES.customers.detail(row.ownerCustomerId),
        },
      ],
    })),
  ];
}
