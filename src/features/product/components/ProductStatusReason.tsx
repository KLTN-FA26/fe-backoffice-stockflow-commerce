import { PRODUCT_STATUS, UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";

import type { Product } from "@/features/product";

const S = UI_LABELS.product.statusReason;

function reasonRows(product: Product) {
  if (product.status === PRODUCT_STATUS.UNPUBLISHED) {
    return [
      { label: S.unpublishReason, value: product.unpublishReason },
      {
        label: S.unpublishedAt,
        value: product.unpublishedAt && formatDateTime(product.unpublishedAt),
      },
    ];
  }
  if (product.status === PRODUCT_STATUS.DISCONTINUED) {
    return [
      { label: S.discontinueReason, value: product.discontinueReason },
      {
        label: S.discontinuedAt,
        value: product.discontinuedAt && formatDateTime(product.discontinuedAt),
      },
    ];
  }
  return [];
}

/**
 * Lý do + mốc ngừng xuất bản / ngừng kinh doanh ngay dưới trạng thái ở header. BE trả các trường này khi
 * UNPUBLISHED / DISCONTINUED (`ck_products_unpublished` / `_discontinued`, docs 01 §5.1 chốt lại 2026-12-04);
 * thiếu trường nào thì bỏ dòng đó.
 */
export function ProductStatusReason({ product }: { product: Product }) {
  const shown = reasonRows(product).filter((row) => row.value);
  if (shown.length === 0) return null;
  return (
    <dl className="border-border-default bg-bg-subtle mb-4 space-y-1.5 rounded-[var(--r-sm)] border p-2.5 text-xs">
      {shown.map((row) => (
        <div key={row.label}>
          <dt className="text-ink-tertiary">{row.label}</dt>
          <dd className="text-ink-primary break-words">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
