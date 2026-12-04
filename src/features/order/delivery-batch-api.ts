/**
 * Lịch giao của đơn — API layer (BE `DeliveryBatchController`, docs 17 §4.5, §5.5). Dùng cho ô chọn đợt giao ở hộp thoại
 * release và panel lịch giao của chi tiết đơn. Endpoint cần `sales-order-delivery-batches:READ` (BE PR #317, V20261124000650:
 * cấp cho mọi vai đọc hợp đồng trước đây và cho vai release, kể cả quản lý kho) nên màn chỉ gọi khi người dùng có mã đó
 * (`ORDER_DELIVERY_BATCH_PERMISSIONS.read`). Dời cửa sổ giao:
 * `delivery-window-api.ts`.
 */

import { api } from "@/lib/api/client";

import { beDeliveryScheduleSchema } from "./delivery-batch-schemas";

import type { z } from "zod";
import type { beBlockingInstallmentSchema, beWindowChangeSchema } from "./delivery-batch-schemas";

export type DeliverySchedule = z.infer<typeof beDeliveryScheduleSchema>;
export type DeliveryBatch = DeliverySchedule["batches"][number];
export type DeliveryWindowChange = z.infer<typeof beWindowChangeSchema>;
export type BatchPayment = NonNullable<DeliveryBatch["payment"]>;
export type BlockingInstallment = z.infer<typeof beBlockingInstallmentSchema>;

export async function getDeliverySchedule(
  orderId: string,
  signal?: AbortSignal,
): Promise<DeliverySchedule> {
  const { data } = await api.get<unknown>(
    `/orders/${encodeURIComponent(orderId)}/delivery-batches`,
    {
      signal,
    },
  );
  return beDeliveryScheduleSchema.parse(data);
}

/**
 * Đợt mặc định của hộp thoại release: đợt sớm nhất chưa release và chưa đóng (BR-29 — BE chỉ nhận đợt kế tiếp; FE chỉ
 * gợi ý, BE vẫn là bên quyết). Không có đợt nào → undefined (bỏ trống, BE tự chọn).
 */
export function nextBatchToRelease<T extends Pick<DeliveryBatch, "seq" | "state" | "releasedAt">>(
  batches: readonly T[],
): T | undefined {
  return [...batches]
    .sort((a, b) => a.seq - b.seq)
    .find(
      (batch) => !batch.releasedAt && (batch.state === "AWAITING_STOCK" || batch.state === "READY"),
    );
}
