/**
 * Đợt giao đủ hàng, chờ xuất kho (soát luồng L7) — BE `GET /orders/releasable-batches?limit=&status=`
 * (`sales-order-releases:UPDATE`; người gắn kho chỉ thấy kho mình). `status=RELEASABLE` (BE mặc định, hàng việc trang chủ):
 * đúng những đơn có `releaseReadiness.releasable` = true; `status=ALL` (màn này mở ở đó, owner WF04) thêm các đợt ĐÃ xuất
 * kho (`state` = RELEASED, `releasedAt`). Cả hai: đơn vừa thay đổi trước, không còn "cửa sổ giao sớm nhất trước".
 * `total` đếm trên tối đa 200 ứng viên mỗi loại (`truncated` khi bị cắt). Không phân trang: màn tải `limit` tối đa một lần.
 */

import { z } from "zod";

import { WORK_QUEUE_API } from "@/constants/dashboard";
import { api } from "@/lib/api/client";

export const RELEASABLE_BATCH_LIMIT = 100;

/** BE `status`: `RELEASABLE` = chờ xuất kho (đang xuất được), `ALL` = thêm các đợt đã xuất kho. */
export const RELEASABLE_BATCH_STATUSES = ["RELEASABLE", "ALL"] as const;
export type ReleasableBatchStatus = (typeof RELEASABLE_BATCH_STATUSES)[number];

export const releasableBatchDtoSchema = z.object({
  orderId: z.string(),
  orderNumber: z.string().nullish(),
  customerId: z.string().nullish(),
  customerName: z.string().nullish(),
  customerCode: z.string().nullish(),
  warehouseId: z.string().nullish(),
  warehouseCode: z.string().nullish(),
  warehouseName: z.string().nullish(),
  /** ORDER (đơn không lịch giao) | BATCH — lạ giữ nguyên chuỗi. */
  kind: z.string().nullish(),
  deliveryBatchId: z.string().nullish(),
  batchSeq: z.number().int().nullish(),
  windowStart: z.string().nullish(),
  windowEnd: z.string().nullish(),
  cartons: z.number().int().nullish(),
  /** `RELEASABLE` (xuất kho được ngay) | `RELEASED` (đã xuất kho — chỉ khi `status=ALL`); thiếu / lạ coi như chờ xuất. */
  state: z.string().nullish(),
  releasedAt: z.string().nullish(),
});

export const releasableBatchesDtoSchema = z.object({
  total: z.number().int().nonnegative(),
  truncated: z.boolean(),
  items: z.array(releasableBatchDtoSchema).default([]),
});

export type ReleasableBatch = z.infer<typeof releasableBatchDtoSchema>;
export type ReleasableBatches = z.infer<typeof releasableBatchesDtoSchema>;

export async function listReleasableBatches(
  status: ReleasableBatchStatus,
  signal?: AbortSignal,
): Promise<ReleasableBatches> {
  const { data } = await api.get<unknown>(WORK_QUEUE_API.releasableBatches, {
    params: { limit: RELEASABLE_BATCH_LIMIT, status },
    signal,
  });
  return releasableBatchesDtoSchema.parse(data);
}
