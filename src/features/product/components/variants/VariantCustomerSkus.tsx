"use client";

import { parseAsArrayOf, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import {
  CUSTOMER_SKU_LABELS as L,
  CUSTOMER_SKU_STATUSES,
  VARIANT_CUSTOMER_SKUS_MAX,
  VARIANT_PERMISSIONS,
} from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { useProductCustomerSkus } from "@/lib/references/customer-skus";
import { statusLabelVi } from "@/lib/status-map";
import { textIncludes } from "@/lib/text-match";
import {
  ColumnFilterButton,
  HeaderMultiOptionFilter,
  withHeaderFilters,
} from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { EmptyState } from "@/components/shared/EmptyState";
import { PanelState } from "@/components/shared/PanelState";
import { Button } from "@/components/ui/button";

import { variantCustomerSkuColumns } from "./variant-customer-sku-columns";

import type { ProductCustomerSku } from "@/lib/references/customer-skus";
import type { Variant } from "../../variant-schemas";

const PAGE_SIZE = 10;
const STATUS_OPTIONS = CUSTOMER_SKU_STATUSES.map((value) => ({
  value,
  label: statusLabelVi(value, "sku") ?? value,
}));
const PARSERS = {
  sku: parseAsString.withDefault(""),
  status: parseAsArrayOf(parseAsStringLiteral(CUSTOMER_SKU_STATUSES)).withDefault([]),
  customer: parseAsString.withDefault(""),
};
const URL_KEYS = { sku: "csSku", status: "csStatus", customer: "csCustomer" } as const;

const ownerText = (row: ProductCustomerSku) =>
  `${row.ownerCustomerName ?? ""} ${row.ownerCustomerCode ?? ""}`;

/**
 * SKU riêng của khách vẽ trên quy cách này (BE #492 `GET /products/{id}/customer-skus?variantId=`,
 * `product-variants:READ`), chỉ để xem: khách nào có hàng in trên phôi này trước khi ngừng xuất bản. BE không có tham số
 * lọc ngoài quy cách gốc nên tải một lần rồi lọc, sắp xếp và phân trang ở đây (backoffice-erp-ui B16).
 */
export function VariantCustomerSkus({
  productId,
  variant,
  productPublished,
}: {
  productId: string;
  variant: Variant;
  /** Sản phẩm đang PUBLISHED: SKU riêng mới bán được (docs 01 §5.1). */
  productPublished: boolean;
}) {
  const canRead = usePermissionChecker()(VARIANT_PERMISSIONS.read);
  const query = useProductCustomerSkus(
    productId,
    { variantId: variant.variantId, page: 0, size: VARIANT_CUSTOMER_SKUS_MAX },
    canRead,
  );
  const [filters, setFilters] = useQueryStates(PARSERS, { urlKeys: URL_KEYS });
  if (!canRead) return null;

  const all = query.data?.items ?? [];
  const total = query.data?.totalElements ?? 0;
  const rows = all.filter(
    (row) =>
      textIncludes(`${row.sku} ${row.name}`, filters.sku) &&
      textIncludes(ownerText(row), filters.customer) &&
      (filters.status.length === 0 || filters.status.some((status) => status === row.status)),
  );
  const columns = withHeaderFilters(
    variantCustomerSkuColumns({
      productPublished,
      variantPublished: variant.status === "PUBLISHED",
    }),
    {
      sku: (
        <ColumnFilterButton
          label={L.colSku}
          value={filters.sku}
          placeholder={L.searchSku}
          onChange={(sku) => void setFilters({ sku })}
        />
      ),
      status: (
        <HeaderMultiOptionFilter
          label={L.colStatus}
          values={filters.status}
          options={STATUS_OPTIONS}
          onToggle={(value) => {
            const status = CUSTOMER_SKU_STATUSES.find((s) => s === value);
            if (!status) return;
            void setFilters({
              status: filters.status.includes(status)
                ? filters.status.filter((s) => s !== status)
                : [...filters.status, status],
            });
          }}
          onClear={() => void setFilters({ status: [] })}
          searchPlaceholder={L.searchStatus}
          emptyLabel={L.noStatus}
        />
      ),
      customer: (
        <ColumnFilterButton
          label={L.colCustomer}
          value={filters.customer}
          placeholder={L.searchCustomer}
          onChange={(customer) => void setFilters({ customer })}
        />
      ),
    },
  );

  return (
    <DetailSection title={query.data ? `${L.title} (${total})` : L.title} bare>
      {query.isPending || query.isError ? (
        <PanelState
          pending={query.isPending}
          failed={query.isError && L.loadError}
          empty={false}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          <DataTable
            label={L.title}
            data={rows}
            columns={columns}
            rowKey={(row) => row.id}
            pageSize={PAGE_SIZE}
            stickyHeader
            emptyState={
              total === 0 ? (
                <EmptyState title={L.empty} description={L.emptyOnVariant} />
              ) : (
                <EmptyState
                  title={L.noResults}
                  action={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void setFilters(null)}
                    >
                      {L.clearFilters}
                    </Button>
                  }
                />
              )
            }
          />
          {total > all.length && (
            <p className="text-ink-tertiary mt-2 text-xs">{L.loadedPart(all.length, total)}</p>
          )}
        </>
      )}
    </DetailSection>
  );
}
