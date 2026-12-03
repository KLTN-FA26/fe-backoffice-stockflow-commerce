/**
 * BE `releaseReadiness` (soát luồng 03/12, BE-API L2 / L7): kho có ra lệnh xuất kho được lúc này không, theo đúng các
 * điều kiện của lệnh xuất kho (`POST /orders/{id}/release`). Có trên chi tiết đơn của nhân viên và ở đầu lịch giao
 * (`GET /orders/{id}/delivery-batches`); null với khách và trên danh sách. `reason` là mã lỗi của lệnh xuất kho (mã lạ giữ
 * nguyên chuỗi, màn hiện câu chung) — FE không tự suy thêm điều kiện nào.
 */

import { z } from "zod";

import { RELEASE_PLAN_KINDS } from "@/constants/labels-order-release";

export const releaseReadinessDtoSchema = z
  .object({
    releasable: z.boolean(),
    reason: z.string().nullish(),
    /** Như `release-warnings.plan.kind`; lạ → null (không đoán). */
    kind: z.enum(RELEASE_PLAN_KINDS).nullish().catch(null),
    deliveryBatchId: z.string().nullish(),
    batchSeq: z.number().int().nullish(),
    neededCartons: z.number().int().nullish(),
    heldCartons: z.number().int().nullish(),
  })
  .transform((dto) => ({
    releasable: dto.releasable,
    reason: dto.releasable ? null : (dto.reason ?? null),
    kind: dto.kind ?? null,
    deliveryBatchId: dto.deliveryBatchId ?? null,
    batchSeq: dto.batchSeq ?? null,
    neededCartons: dto.neededCartons ?? null,
    heldCartons: dto.heldCartons ?? null,
  }));

/** Kiểu UI đọc (đã chuẩn hoá: vắng → null). */
export const releaseReadinessSchema = z.object({
  releasable: z.boolean(),
  reason: z.string().nullable(),
  kind: z.enum(RELEASE_PLAN_KINDS).nullable(),
  deliveryBatchId: z.string().nullable(),
  batchSeq: z.number().int().nullable(),
  neededCartons: z.number().int().nullable(),
  heldCartons: z.number().int().nullable(),
});

export type ReleaseReadiness = z.infer<typeof releaseReadinessSchema>;
