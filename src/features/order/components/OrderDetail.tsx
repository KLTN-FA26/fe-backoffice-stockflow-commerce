"use client";

import { onlineManager } from "@tanstack/react-query";
import { use } from "react";

import { ORDER_PERMISSIONS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { useLiveOrderPayment } from "../live-payment";
import { useOrder } from "../queries";

import { OrderDetailBody } from "./OrderDetailBody";
import { OrderLoadError } from "./OrderLoadError";
import { OrderPermissionGate } from "./OrderPermissionGate";
import { OrderDetailSkeleton } from "./OrderSkeletons";

import type { OrderDetailSlots } from "../detail-slots";

interface OrderDetailProps extends OrderDetailSlots {
  params: Promise<{ id: string }>;
}

export function OrderDetail({ params, ...slots }: OrderDetailProps) {
  const { id } = use(params);
  return (
    <OrderPermissionGate permissions={[ORDER_PERMISSIONS.viewPage]}>
      <OrderDetailContent id={id} slots={slots} />
    </OrderPermissionGate>
  );
}

function OrderDetailContent({ id, slots }: { id: string; slots: OrderDetailSlots }) {
  const can = usePermissionChecker();
  // READ = đọc dữ liệu (tách khỏi VIEW_PAGE mở trang — BE ADR-0004): thiếu thì không gọi API
  // UI-only — Backend phải re-check (@RequiresPermission sales-orders:READ trên OrderController)
  const canRead = can(ORDER_PERMISSIONS.read);
  const query = useOrder(id, { enabled: canRead });
  // Breadcrumb hiện mã đơn (SO-…) thay vì orderId (UUID của BE), như NCC
  useBreadcrumbLabel(id, query.data?.orderNumber);
  // Đơn "Chờ thanh toán": tiền về qua bank feed thì đơn tự sang "Đã xác nhận" — trang tự hỏi lại, không cần F5
  useLiveOrderPayment(id, query.data);

  if (!canRead) return <OrderLoadError error={null} kind="no-read" />;

  // isPending (không dùng isLoading): retry bị tạm dừng khi cửa sổ mất focus → query vẫn pending
  // nhưng fetchStatus "paused"; dùng isLoading sẽ rơi xuống nhánh lỗi và hiện nhầm "không tìm thấy".
  if (query.isPending) {
    if (query.fetchStatus === "paused" && !onlineManager.isOnline()) {
      return <OrderLoadError error={null} kind="network" onRetry={() => void query.refetch()} />;
    }
    return <OrderDetailSkeleton />;
  }

  if (query.isError) {
    return <OrderLoadError error={query.error} onRetry={() => void query.refetch()} />;
  }

  return <OrderDetailBody order={query.data} can={can} slots={slots} />;
}
