import Link from "next/link";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";

import type { ReactNode } from "react";
import type { InventoryItem } from "../../types";

const L = UI_LABELS.inventoryItem;

/**
 * Đầu trang chi tiết hồ sơ hàng tồn (backoffice-erp-ui B9): SKU lớn làm tên đối tượng, dưới là SKU này thuộc sản phẩm /
 * biến thể nào và của khách nào (BE #571) — mọi hồ sơ hàng tồn là SKU riêng của khách, khách là thông tin định danh
 * chính. Hồ sơ không có vòng đời / trạng thái và không có việc nguy hiểm nên không có nút chuyển trạng thái hay menu "⋯".
 */
export function ItemObjectHeader({ item }: { item: InventoryItem }) {
  const owner = item.ownerCustomerId ? (
    <>
      <Link href={ADMIN_ROUTES.customers.detail(item.ownerCustomerId)} className="hover:underline">
        {item.ownerCustomerName ?? item.ownerCustomerCode}
      </Link>
      {item.ownerCustomerName && item.ownerCustomerCode && ` (${item.ownerCustomerCode})`}
    </>
  ) : null;
  const facts: { label: string; value: ReactNode }[] = [
    { label: L.owner.product, value: item.productName },
    { label: L.owner.variant, value: item.variantName },
    { label: L.owner.customer, value: owner },
  ].filter((fact) => Boolean(fact.value));
  return (
    <header className="mb-5 min-w-0 space-y-1.5">
      <h1 className="text-ink-primary font-[family-name:var(--font-display)] text-2xl leading-tight font-semibold tracking-tight break-all">
        {item.sku}
      </h1>
      {facts.length > 0 ? (
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-[0.8125rem]">
          {facts.map((fact) => (
            <div key={fact.label} className="flex min-w-0 gap-1.5">
              <dt className="text-ink-tertiary">{fact.label}</dt>
              <dd className="text-ink-primary truncate font-medium">{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-ink-secondary text-[0.8125rem]">{L.title}</p>
      )}
    </header>
  );
}
