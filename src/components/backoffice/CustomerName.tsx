"use client";

import { cn } from "cn";
import Link from "next/link";

import { ADMIN_ROUTES, CUSTOMER_FALLBACK_LABEL, CUSTOMER_PERMISSIONS } from "@/constants";
import { useCan } from "@/lib/auth/components/Can";
import { useCustomerRef } from "@/lib/references/customer-lookup";
import { EmptyCell } from "@/components/shared/column-helpers";

/**
 * Tên khách. Ưu tiên `name` do BE kèm sẵn trong dòng dữ liệu (đợt thanh toán, phiếu thu, đơn — kế toán
 * thấy tên mà không cần quyền xem khách, BE-15) → không gọi thêm API nào. Không có `name` thì tra theo
 * id khi có `customer-customers:READ` (BE thêm role check Sales / Quản trị TMĐT). Không có cả hai →
 * hiện mã khách BE trả (`code`), không có mã thì nhãn trung tính "Khách hàng" — không mảnh UUID, không UUID trong
 * tooltip (BO-UX-6), không đoán tên. Không có `id` → chữ thường (không có trang nào để mở); không biết gì về khách → "—".
 */
export function CustomerName({
  id,
  name,
  code,
  link = true,
  className = "text-ink-primary",
}: {
  id: string | null | undefined;
  name?: string | null;
  code?: string | null;
  link?: boolean;
  /** Type and colour of the plain name. A name that opens the customer's page is always link blue. */
  className?: string;
}) {
  const canRead = useCan(CUSTOMER_PERMISSIONS.read);
  const ref = useCustomerRef(id, canRead && !name);
  if (!id && !name && !code) return <EmptyCell />;
  const label = name || ref.data?.fullName || code || CUSTOMER_FALLBACK_LABEL;
  const title = code && code !== label ? code : undefined;
  if (!link || !canRead || !id)
    return (
      <span className={className} title={title}>
        {label}
      </span>
    );
  return (
    <Link
      href={ADMIN_ROUTES.customers.detail(id)}
      className={cn(className, "text-accent-text hover:underline")}
      title={ref.data?.email ?? title}
      onClick={(event) => event.stopPropagation()}
    >
      {label}
    </Link>
  );
}
