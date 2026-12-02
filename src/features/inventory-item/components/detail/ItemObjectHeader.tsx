import { UI_LABELS } from "@/constants";

import type { InventoryItem, InventoryItemSummary } from "../../types";

const L = UI_LABELS.inventoryItem;

/**
 * Đầu trang chi tiết hồ sơ hàng tồn (backoffice-erp-ui B9): SKU lớn làm tên đối tượng, dưới là SKU này thuộc sản phẩm /
 * biến thể nào. Hồ sơ không có vòng đời / trạng thái và không có việc nguy hiểm nên không có nút chuyển trạng thái hay
 * menu "⋯". Khách sở hữu SKU riêng: BE chưa trả (BE #571) — không đoán từ mã SKU.
 */
export function ItemObjectHeader({
  item,
  summary,
}: {
  item: InventoryItem;
  summary?: InventoryItemSummary;
}) {
  const facts = [
    { label: L.owner.product, value: summary?.productName },
    { label: L.owner.variant, value: summary?.variantName },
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
