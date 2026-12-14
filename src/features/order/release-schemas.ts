/**
 * Release đơn — input của form (`POST /orders/{id}/release`, BE `ReleaseOrderRequest`): kho bắt buộc (`@NotNull
 * warehouseId`); đợt giao (`deliveryBatchId`) tuỳ chọn — bỏ trống = đợt kế tiếp (docs 17 BR-29). Không còn hình thức
 * giao. Dùng với react-hook-form + zodResolver.
 */

import { z } from "zod";

import { ORDER_RELEASE_REFUSAL_LABELS, RELEASE_PLAN_KINDS } from "@/constants/labels-order-release";
import { ORDER_STATUS_UNKNOWN } from "@/constants/statuses";

export const releaseFormSchema = z.object({
  warehouseId: z.string().min(1, ORDER_RELEASE_REFUSAL_LABELS.warehouseField),
  deliveryBatchId: z.string().optional(),
});

export type ReleaseFormValues = z.infer<typeof releaseFormSchema>;

/**
 * `GET /orders/{id}/release-warnings` (BE `OrderReleaseController`, WF4-OVERDUE-WARN): what to know before releasing,
 * never a reason to refuse it. `creditWarning.outcome` is `OVERDUE` when the customer has a payment instalment past its
 * due day; the field is absent (or null) when there is nothing to warn about — the same shape as the contract's
 * `creditWarning` (docs 15 BR-11).
 */
/**
 * `plan` (D58 §2.F, §3.5): lệnh release kế tiếp sẽ xuất gì — cả đơn, một đợt, hàng giao lại chuyến riêng, hay đợt kèm
 * hàng giao lại. Mọi trường nullish; `kind` lạ → UNKNOWN (hộp thoại như cũ); `blockedBy` = mã lỗi release sẽ trả nếu bấm
 * ngay (KHÔNG báo trước lỗi giữ đơn / tồn / kho).
 */
const releasePlanSchema = z
  .object({
    kind: z
      .enum([...RELEASE_PLAN_KINDS, ORDER_STATUS_UNKNOWN])
      .nullish()
      .catch(ORDER_STATUS_UNKNOWN),
    deliveryBatchId: z.string().nullish(),
    batchSeq: z.number().nullish(),
    redeliveryCaseIds: z.array(z.string()).nullish(),
    receiptNumbers: z.array(z.string()).nullish(),
    blockedBy: z.string().nullish(),
    /** REDELIVERY: kho hàng hoàn về; MAKE_UP: kho đã xuất đợt bị thiếu; loại khác: kho xuất của đơn (null khi chưa chọn). */
    warehouseId: z.string().nullish(),
    /** P7c: thẻ giao thiếu có giao bù được xuất — một mình (MAKE_UP) hoặc đi cùng đợt (BATCH, REDELIVERY_WITH_NEXT_BATCH). */
    makeUpCardIds: z.array(z.string()).nullish(),
  })
  .transform((plan) => ({
    kind: plan.kind ?? ORDER_STATUS_UNKNOWN,
    deliveryBatchId: plan.deliveryBatchId ?? null,
    batchSeq: plan.batchSeq ?? null,
    redeliveryCaseIds: plan.redeliveryCaseIds ?? [],
    receiptNumbers: plan.receiptNumbers ?? [],
    blockedBy: plan.blockedBy ?? null,
    warehouseId: plan.warehouseId ?? null,
    makeUpCardIds: plan.makeUpCardIds ?? [],
  }));

export const releaseWarningsSchema = z.object({
  creditWarning: z.object({ outcome: z.string() }).nullish(),
  plan: releasePlanSchema.nullish().catch(null),
});

export type ReleasePlan = z.output<typeof releasePlanSchema>;

export type ReleaseWarnings = z.infer<typeof releaseWarningsSchema>;
