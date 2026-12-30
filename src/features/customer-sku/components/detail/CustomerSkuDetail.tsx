"use client";

import { parseAsString, useQueryState } from "nuqs";

import { CUSTOMER_SKU_PAGE_LABELS as L } from "@/constants";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { Notice } from "@/components/shared/Notice";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { useCustomerSku } from "../../queries";
import { unsellableReason } from "../../selectors";
import { ApprovedDesignSection } from "./ApprovedDesignSection";
import { CustomerSkuError } from "./CustomerSkuError";
import { CustomerSkuObjectHeader } from "./CustomerSkuObjectHeader";
import { CustomerSkuProfile } from "./CustomerSkuProfile";

import type { ReactNode } from "react";
import type { CustomerSkuItem } from "../../types";

/** Một tab của trang — module khác lấp ở lớp ghép (`components/backoffice`), không import chéo feature. */
export interface CustomerSkuTab {
  value: string;
  label: string;
  content: ReactNode;
}

const ID_PREFIX = "customer-sku";

/**
 * Chi tiết một SKU khách (docs 01 §4.8, chốt lại 2026-12-28), cùng dáng trang quy cách: header → khung hồ sơ → bản duyệt
 * và quy cách in cố định → file thiết kế → tab các nhóm ít dùng (chỉ tab người xem có quyền, tab đang chọn trên URL `?tab=`).
 */
export function CustomerSkuDetail({
  id,
  tabsOf,
  viewerOf,
  filesOf,
}: {
  id: string;
  tabsOf: (item: CustomerSkuItem) => readonly CustomerSkuTab[];
  /** Nút mở bản 2D / 3D, dưới ảnh của bản đã duyệt. */
  viewerOf: (item: CustomerSkuItem) => ReactNode;
  /** Khối "File thiết kế", dưới bản đã duyệt. */
  filesOf: (item: CustomerSkuItem) => ReactNode;
}) {
  const query = useCustomerSku(id);
  const [tab, setTab] = useQueryState("tab", parseAsString);
  // Breadcrumb hiện SKU thay cho id (backoffice-erp-ui B17b)
  useBreadcrumbLabel(id, query.data?.sku);

  if (query.isPending) return <PageSkeleton variant="detail" />;
  if (!query.data)
    return <CustomerSkuError error={query.error} onRetry={() => void query.refetch()} />;

  const item = query.data;
  const unsellable = unsellableReason(item);
  const tabs = tabsOf(item);
  const current = tabs.find(({ value }) => value === tab) ?? tabs[0];
  return (
    <div className="surface-soft surface-compact">
      <CustomerSkuObjectHeader item={item} />
      <CustomerSkuProfile item={item} />
      {unsellable && (
        <Notice tone="warning" className="mb-5">
          {unsellable}
        </Notice>
      )}
      <ApprovedDesignSection item={item} viewer={viewerOf(item)} />
      {filesOf(item)}
      {current && (
        <div className="mt-6">
          <PageTabs
            tabs={tabs.map(({ value, label }) => ({ value, label }))}
            value={current.value}
            onChange={(next) => void setTab(next === tabs[0]?.value ? null : next)}
            idPrefix={ID_PREFIX}
            ariaLabel={L.detail.tabs}
          />
          <PageTabPanel idPrefix={ID_PREFIX} value={current.value}>
            {current.content}
          </PageTabPanel>
        </div>
      )}
    </div>
  );
}
