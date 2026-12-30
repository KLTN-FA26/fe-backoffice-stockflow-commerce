import { CUSTOMER_SKU_LABELS } from "@/constants";

import type { CustomerSkuItem } from "./types";

const PUBLISHED = "PUBLISHED";

type Parents = Pick<CustomerSkuItem, "productStatus" | "sourceStatus">;

/** Docs 01 §5.1 (chốt lại 2026-12-04): SKU chỉ bán được khi sản phẩm và quy cách gốc đều đang xuất bản. */
export const isSellable = ({ productStatus, sourceStatus }: Parents): boolean =>
  productStatus === PUBLISHED && sourceStatus === PUBLISHED;

/** Vì sao một SKU đang dùng mà không bán được; null khi bán được, hoặc khi chính SKU đã bị chặn / ngừng. */
export function unsellableReason(item: Parents & Pick<CustomerSkuItem, "status">): string | null {
  if (item.status !== "ACTIVE" || isSellable(item)) return null;
  return item.productStatus === PUBLISHED
    ? CUSTOMER_SKU_LABELS.unsellableVariant
    : CUSTOMER_SKU_LABELS.unsellableProduct;
}
