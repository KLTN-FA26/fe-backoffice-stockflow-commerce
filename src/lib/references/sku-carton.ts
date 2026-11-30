/**
 * Số cái chuẩn / thùng của một SKU riêng của khách (kltn-docs 13 §3: màn giá nội bộ hiện số cái / thùng; 01 BR-03).
 * BE #490/#491: SKU riêng không có thùng riêng mà đóng theo thùng của quy cách gốc, và `GET /customer-skus`
 * (`product-variants:READ`) đã trả sẵn `unitsPerCarton` của thùng đó — không gọi `uom-conversions` theo id SKU riêng
 * (BE trả 404: SKU riêng không phải biến thể).
 * `null` = quy cách gốc chưa có thùng, hoặc không phải SKU riêng của khách này.
 */

import { useCustomerSkus } from "./customer-skus";

export function useSkuUnitsPerCarton(customerId: string, sku: string, enabled: boolean) {
  const skus = useCustomerSkus(customerId, enabled);
  const owned = skus.data?.find((s) => s.sku.toUpperCase() === sku.toUpperCase());
  return {
    unitsPerCarton: owned?.unitsPerCarton ?? null,
    isPending: enabled && skus.isPending,
  };
}
