"use client";

import { parseAsString, useQueryState } from "nuqs";

import { VARIANT_PERMISSIONS } from "@/constants";
import { CUSTOMER_DETAIL_LABELS } from "@/constants/labels-customer-detail";
import { useCustomerSkus } from "@/lib/references/customer-skus";
import { textIncludes } from "@/lib/text-match";
import { useCustomerSkuTransition } from "@/components/backoffice/CustomerSkuTransition";
import { ColumnFilterButton, withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { DataTable } from "@/components/shared/DataTable";
import { QueryPanel } from "@/components/shared/QueryPanel";

import { customerSkuColumns } from "./customer-sku-columns";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const L = CUSTOMER_DETAIL_LABELS.skus;
const PAGE_SIZES = [5, 10, 20, 50];

/**
 * SKU riêng của khách (docs 01 §1 "SKU thành phẩm theo mẫu của khách", §2; 12 §4.6 bước 18): có khi thiết kế được
 * duyệt, Điều phối nhập mã lúc duyệt. Sale tra để đưa vào báo giá; Quản lý kinh doanh khoá / ngừng dùng. BE
 * `GET /customer-skus?customerId=` (`product-variants:READ`), trả cả danh sách nên lọc và phân trang ở đây. Quyền chuyển
 * trạng thái UI-only — BE re-check.
 */
export function CustomerSkusCard({
  customerId,
  can,
}: {
  customerId: string;
  can: (code: PermissionCode) => boolean;
}) {
  const canRead = can(VARIANT_PERMISSIONS.read);
  const query = useCustomerSkus(customerId, canRead);
  const { start, busy, feedback } = useCustomerSkuTransition();
  const [text, setText] = useQueryState("ownSku", parseAsString.withDefault(""));
  if (!canRead) return null;
  const all = query.data ?? [];

  return (
    <div className="mb-6">
      <QueryPanel
        title={L.title}
        count={query.data?.length}
        query={query}
        failed={L.loadError}
        empty={all.length === 0 && L.empty}
      >
        <DataTable
          label={L.title}
          data={all.filter((sku) => textIncludes(`${sku.sku} ${sku.name}`, text))}
          columns={withHeaderFilters(customerSkuColumns({ can, busy, onAction: start }), {
            sku: (
              <ColumnFilterButton
                label={L.columns.sku}
                value={text}
                placeholder={L.search}
                onChange={(next) => void setText(next || null)}
              />
            ),
          })}
          rowKey={(sku) => sku.id}
          pageSize={PAGE_SIZES[0]}
          pageSizeOptions={PAGE_SIZES}
          emptyState={L.noMatch}
        />
      </QueryPanel>
      {feedback}
    </div>
  );
}
