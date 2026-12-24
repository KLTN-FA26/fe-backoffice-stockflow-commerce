"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { ADMIN_ROUTES, ORDER_FLOW_LABELS, ORDER_PERMISSIONS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { Button } from "@/components/ui/button";

const SIZE = "h-(--action-h) rounded-(--action-radius) px-(--action-px)";
const PRIMARY = `bg-brand text-ink-inverse hover:bg-brand-hover hover:text-ink-inverse ${SIZE}`;

/** Đơn cần quay về; `orderNumber` vắng (BE cũ / màn chưa tra được) → nhãn chung "Về đơn hàng", không bịa số đơn. */
export interface BackToOrderTarget {
  orderId: string;
  orderNumber?: string | null;
}

/**
 * Người xem có được mở màn đơn không: màn chi tiết đơn chặn route bằng `sales-orders:VIEW_PAGE` và tải dữ liệu bằng
 * `sales-orders:READ` — cần cả hai thì nút mới dẫn tới một trang xem được (không dẫn vào trang 403).
 * UI-only — Backend phải re-check ở màn đơn.
 */
export function useCanOpenOrder(): boolean {
  const can = usePermissionChecker();
  return can(ORDER_PERMISSIONS.viewPage) && can(ORDER_PERMISSIONS.read);
}

/**
 * Nút chính "Về đơn SO-…" sau khi xong một bước kho / vận chuyển (WEB-BACK-0303): chỉ là liên kết tới chi tiết đơn để
 * người dùng tự làm bước kế tiếp — KHÔNG tự chuyển trang. Không đủ quyền đọc đơn → không hiện.
 */
export function BackToOrderButton({
  orderId,
  orderNumber,
  className,
  quiet = false,
}: BackToOrderTarget & {
  className?: string;
  /** Nút viền — trang còn việc chính khác ("Mở chuyến xe", "Lập kế hoạch xếp xe"…). */
  quiet?: boolean;
}) {
  const canOpen = useCanOpenOrder();
  if (!canOpen) return null;
  return (
    <Button
      asChild
      size="sm"
      variant={quiet ? "outline" : "default"}
      className={className ?? (quiet ? SIZE : PRIMARY)}
    >
      <Link href={ADMIN_ROUTES.orders.detail(orderId)}>
        <ArrowLeft className="size-3.5" /> {ORDER_FLOW_LABELS.backToOrder(orderNumber)}
      </Link>
    </Button>
  );
}

/**
 * Một nút "Về đơn …" cho mỗi đơn khác nhau (kế hoạch xếp xe / chuyến xe có thể chở nhiều đơn); trùng `orderId` gộp một.
 * Không có đơn hoặc không đủ quyền → không hiện gì.
 */
export function BackToOrderList({
  orders,
  className,
  quiet,
}: {
  orders: readonly BackToOrderTarget[];
  className?: string;
  /** Nút viền (xem `BackToOrderButton`). */
  quiet?: boolean;
}) {
  const canOpen = useCanOpenOrder();
  const unique = new Map<string, BackToOrderTarget>();
  for (const order of orders) {
    const known = unique.get(order.orderId);
    // Lô đầu có thể thiếu số đơn mà lô sau có → giữ số đơn nếu có
    if (!known || (!known.orderNumber && order.orderNumber)) unique.set(order.orderId, order);
  }
  if (!canOpen || unique.size === 0) return null;
  return (
    <nav
      aria-label={ORDER_FLOW_LABELS.backToOrdersAria}
      className={className ?? "flex flex-wrap gap-2"}
    >
      {[...unique.values()].map((order) => (
        <BackToOrderButton key={order.orderId} {...order} quiet={quiet} />
      ))}
    </nav>
  );
}
