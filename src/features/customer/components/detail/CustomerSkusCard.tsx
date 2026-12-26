"use client";

import { useState } from "react";
import { parseAsString, useQueryState } from "nuqs";

import { CUSTOMER_DETAIL_LABELS } from "@/constants/labels-customer-detail";
import {
  customerSkuActionError,
  useCustomerSkus,
  useTransitionCustomerSku,
} from "@/lib/references/customer-skus";
import { textIncludes } from "@/lib/text-match";
import { ColumnFilterButton, withHeaderFilters } from "@/components/shared/ColumnHeaderFilter";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable } from "@/components/shared/DataTable";
import { Notice } from "@/components/shared/Notice";
import { QueryPanel } from "@/components/shared/QueryPanel";

import { SKU_ACTION_LABEL, customerSkuColumns } from "./customer-sku-columns";

import type { CustomerSku, CustomerSkuAction } from "@/lib/references/customer-skus";
import type { SkuRights } from "./customer-sku-columns";

const L = CUSTOMER_DETAIL_LABELS.skus;
const PAGE_SIZES = [5, 10, 20, 50];
const CONFIRM: Partial<Record<CustomerSkuAction, (sku: string) => [string, string]>> = {
  block: (sku) => [
    `Tạm chặn SKU ${sku}?`,
    "Khách và Sale không đưa SKU này vào báo giá / đơn mới cho tới khi kích hoạt lại.",
  ],
  obsolete: (sku) => [
    `Ngừng dùng SKU ${sku}?`,
    "SKU riêng ngừng dùng không bán lại được và không hoàn tác. Chứng từ cũ vẫn giữ nguyên.",
  ],
};

/**
 * SKU riêng của khách (docs 01 §1 "SKU thành phẩm theo mẫu của khách", §2; 12 §4.6 bước 18): sinh khi thiết kế được
 * duyệt, không tạo tay. Sale tra để đưa vào báo giá; Quản lý kinh doanh khoá / ngừng dùng. BE
 * `GET /customer-skus?customerId=` (`product-variants:READ`), trả cả danh sách nên lọc và phân trang ở đây. Quyền chuyển
 * trạng thái UI-only — BE re-check.
 */
export function CustomerSkusCard({
  customerId,
  canRead,
  canBlock,
  canApprove,
}: SkuRights & { customerId: string; canRead: boolean }) {
  const query = useCustomerSkus(customerId, canRead);
  const transition = useTransitionCustomerSku();
  const [text, setText] = useQueryState("ownSku", parseAsString.withDefault(""));
  const [pending, setPending] = useState<{ sku: CustomerSku; action: CustomerSkuAction } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  if (!canRead) return null;

  const run = (sku: CustomerSku, action: CustomerSkuAction) =>
    transition.mutate(
      { sku, action },
      {
        onSuccess: () => setPending(null),
        onError: (e) => setError(customerSkuActionError(e)),
      },
    );
  const start = (sku: CustomerSku, action: CustomerSkuAction) => {
    setError(null);
    if (CONFIRM[action]) setPending({ sku, action });
    else run(sku, action);
  };
  const confirmCopy = pending ? CONFIRM[pending.action]?.(pending.sku.sku) : undefined;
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
          columns={withHeaderFilters(
            customerSkuColumns({
              canBlock,
              canApprove,
              busy: transition.isPending,
              onAction: start,
            }),
            {
              sku: (
                <ColumnFilterButton
                  label={L.columns.sku}
                  value={text}
                  placeholder={L.search}
                  onChange={(next) => void setText(next || null)}
                />
              ),
            },
          )}
          rowKey={(sku) => sku.id}
          pageSize={PAGE_SIZES[0]}
          pageSizeOptions={PAGE_SIZES}
          emptyState={L.noMatch}
        />
      </QueryPanel>
      {error && !pending && (
        <Notice tone="danger" live className="mt-2">
          {error}
        </Notice>
      )}
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title={confirmCopy?.[0] ?? ""}
        description={confirmCopy?.[1] ?? ""}
        confirmLabel={pending ? SKU_ACTION_LABEL[pending.action] : ""}
        variant="danger"
        loading={transition.isPending}
        closeOnConfirm={false}
        error={error}
        onConfirm={() => pending && run(pending.sku, pending.action)}
      />
    </div>
  );
}
