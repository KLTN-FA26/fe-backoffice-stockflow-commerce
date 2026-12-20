"use client";

import { PackageCheck } from "lucide-react";
import { useState } from "react";

import {
  ORDER_DELIVERY_BATCH_PERMISSIONS,
  ORDER_RELEASE_LABELS,
  ORDER_SHIPPING_WAREHOUSE_PERMISSIONS,
} from "@/constants";
import { ActionTrigger } from "@/components/shared/ObjectActions";

import { useChosenShippingWarehouse } from "../queries";
import { OrderReleaseDialog } from "./OrderReleaseDialog";

import type { PermissionCode } from "@/lib/auth";
import type { OrderEstimateSlot } from "../estimate-slot";
import type { Order } from "../types";

interface OrderReleaseActionProps {
  order: Pick<Order, "orderId" | "orderNumber" | "lines" | "warehouseName"> &
    Partial<Pick<Order, "shippingWarehouseName">>;
  can: (code: PermissionCode) => boolean;
  estimateSlot?: OrderEstimateSlot;
  /** "Xuất kho đợt N" theo `releaseReadiness` (dải việc tiếp theo); vắng = "Xuất kho". */
  label?: string;
  /** L2: BE nói chưa xuất kho được — nút khoá, lý do ở `title` (và ngay cạnh, trên dải việc tiếp theo). */
  blockedReason?: string | null;
}

/**
 * Nút "Release đơn" + hộp thoại chọn kho xuất / đợt giao (BE `OrderReleaseController`, docs 17 §4.2 bước 5). Hiện khi
 * `allowedOrderActions` cho phép (đơn CONFIRMED + `sales-order-releases:UPDATE` — quản lý kho của kho xuất). Hộp thoại chỉ mount khi mở nên mỗi lần mở là
 * một lần thử mới (form và Idempotency-Key sạch).
 */
export function OrderReleaseAction({
  order,
  can,
  estimateSlot,
  label,
  blockedReason,
}: OrderReleaseActionProps) {
  const [open, setOpen] = useState(false);
  // Kho xuất đã chọn (docs 17 §4.2 bước 2; Điều phối chọn từ 18/12) → chọn sẵn ở hộp thoại; không có quyền đọc / chưa chọn thì để trống.
  const chosenWarehouse = useChosenShippingWarehouse(order.orderId, {
    enabled: can(ORDER_SHIPPING_WAREHOUSE_PERMISSIONS.read),
  });
  return (
    <>
      <ActionTrigger
        icon={PackageCheck}
        label={label ?? ORDER_RELEASE_LABELS.button}
        onClick={() => setOpen(true)}
        disabled={!!blockedReason}
        title={blockedReason ?? undefined}
      />
      {open && !blockedReason && (
        <OrderReleaseDialog
          order={order}
          // UI-only — Backend phải re-check (lịch giao: GET /orders/{id}/delivery-batches cần sales-order-delivery-batches:READ)
          canChooseBatch={can(ORDER_DELIVERY_BATCH_PERMISSIONS.read)}
          defaultWarehouseId={chosenWarehouse.data}
          estimateSlot={estimateSlot}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
