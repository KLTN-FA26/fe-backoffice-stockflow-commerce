"use client";

import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { formatNumber } from "@/lib/format/number";
import { useProductCustomerSkus } from "@/lib/references/customer-skus";

/**
 * Trong hộp xác nhận tạm chặn / ngừng dùng quy cách hoặc ngừng kinh doanh sản phẩm: bao nhiêu SKU riêng của khách bị
 * kéo theo (BE #492 `GET /products/{id}/customer-skus`, chỉ đọc `totalElements`). Không có SKU nào thì không nói gì;
 * lỗi tải không chặn thao tác.
 */
export function CustomerSkuImpact({
  productId,
  variantId,
  enabled,
  consequence,
}: {
  productId: string;
  /** Quy cách gốc đang đổi trạng thái; vắng = cả sản phẩm. */
  variantId?: string;
  /** Hộp đang mở và người dùng đọc được biến thể. */
  enabled: boolean;
  /** Điều xảy ra với các SKU đó, nối sau số lượng. */
  consequence: string;
}) {
  const query = useProductCustomerSkus(productId, { variantId, page: 0, size: 1 }, enabled);
  if (!enabled) return null;
  if (query.isPending) {
    return <p className="text-ink-tertiary text-xs">Đang kiểm tra SKU riêng của khách…</p>;
  }
  if (query.isError) {
    return (
      <p className="text-ink-tertiary text-xs">
        Không kiểm tra được SKU riêng của khách; thao tác vẫn thực hiện được.
      </p>
    );
  }
  const total = query.data.totalElements;
  if (total === 0) return null;
  const href = `${ADMIN_ROUTES.products.detail(productId)}?tab=customerSkus${
    variantId ? `&csVariant=${encodeURIComponent(variantId)}` : ""
  }`;
  return (
    <p className="text-warning-ink text-xs font-medium">
      {formatNumber(total)} SKU riêng của khách {consequence}{" "}
      <Link href={href} className="text-accent-text font-medium hover:underline">
        Xem danh sách
      </Link>
    </p>
  );
}
