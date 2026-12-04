import Link from "next/link";
import { Building2 } from "lucide-react";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";

import { CopyButton } from "@/components/shared/CopyButton";

import type { InventoryItem } from "../../types";

const L = UI_LABELS.inventoryItem;

/**
 * Đầu trang chi tiết hồ sơ hàng tồn (backoffice-erp-ui B10, cùng dáng chi tiết biến thể): tên hàng làm tiêu đề (tên biến
 * thể đã gồm tên sản phẩm — chỉ khi không có mới dùng tên sản phẩm), dòng dưới là SKU (mã quét / tra, sao chép được) và
 * khách sở hữu (BE #571 — mọi hồ sơ hàng tồn là SKU riêng của khách) dẫn sang chi tiết khách. Hồ sơ không có vòng đời /
 * trạng thái và không có việc nguy hiểm nên không có nút chuyển trạng thái hay menu "⋯".
 */
export function ItemObjectHeader({ item }: { item: InventoryItem }) {
  const name = item.variantName ?? item.productName ?? item.sku;
  return (
    <header className="mb-5 min-w-0 space-y-1.5">
      <h1 className="text-ink-primary font-[family-name:var(--font-display)] text-2xl leading-tight font-semibold tracking-tight break-words">
        {name}
      </h1>
      <div className="text-ink-secondary flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8125rem]">
        <span className="text-ink-primary inline-flex items-center gap-1 font-[family-name:var(--font-mono)] font-medium">
          {item.sku}
          <CopyButton value={item.sku} />
        </span>
        {item.ownerCustomerId && (
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <Building2
              className="text-ink-tertiary size-3.5 shrink-0"
              aria-label={L.owner.customer}
            />
            <Link
              href={ADMIN_ROUTES.customers.detail(item.ownerCustomerId)}
              className="text-accent-text truncate hover:underline"
            >
              {item.ownerCustomerName ?? item.ownerCustomerCode}
            </Link>
            {item.ownerCustomerName && item.ownerCustomerCode && (
              <span className="text-ink-tertiary font-[family-name:var(--font-mono)]">
                {item.ownerCustomerCode}
              </span>
            )}
          </span>
        )}
      </div>
    </header>
  );
}
