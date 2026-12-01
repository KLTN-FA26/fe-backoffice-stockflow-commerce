/**
 * Hộp thoại release theo `release-warnings.plan` (D58 §2.F) — selector THUẦN: tiêu đề, kho chọn sẵn / khoá, có ô chọn đợt
 * không, `deliveryBatchId` gửi kèm, câu khoá nút theo `blockedBy`. Không có `plan` (BE cũ) hoặc `kind` lạ → như cũ.
 * UI-only — Backend phải re-check (`POST /orders/{id}/release` trả đúng các mã này).
 */

import {
  ORDER_RELEASE_LABELS,
  ORDER_RELEASE_PLAN_LABELS,
  ORDER_RELEASE_REFUSAL_LABELS,
} from "@/constants";

import type { ReleasePlan } from "./release-schemas";

const P = ORDER_RELEASE_PLAN_LABELS;

export interface ReleasePlanView {
  /** `plan.kind`; null khi BE chưa trả `plan`. */
  kind: ReleasePlan["kind"] | null;
  title: string;
  /** Lệnh xuất hàng giao lại (chuyến riêng hoặc kèm đợt). */
  redelivery: boolean;
  /** REDELIVERY: kho hàng hoàn về — khoá ô kho (release từ kho khác → 409 CONFLICT). */
  lockedWarehouseId: string | null;
  /** Kho chọn sẵn khi chưa có kho của đơn (`plan.warehouseId`, có thể null). */
  suggestedWarehouseId: string | null;
  /** REDELIVERY*: ẩn ô chọn đợt (chọn đợt khác → DELIVERY_BATCH_NOT_NEXT). */
  hideBatchField: boolean;
  /** Đợt gửi kèm khi ô đợt bị ẩn (`plan.deliveryBatchId`); vắng → BE lấy đợt kế tiếp. */
  batchId: string | undefined;
  /** Câu khoá nút Release (`blockedBy` ≠ null), hoặc null. */
  blocked: string | null;
}

/** Câu khoá nút theo mã `blockedBy`; mã lạ → câu chung (không đoán). */
function blockedMessage(code: string): string {
  if (code === "DELIVERY_BATCH_ALL_RELEASED") return ORDER_RELEASE_REFUSAL_LABELS.batchAllReleased;
  return P.blockedBy[code] ?? P.blockedFallback;
}

export function releasePlanView(plan: ReleasePlan | null | undefined): ReleasePlanView {
  const base: ReleasePlanView = {
    kind: plan?.kind ?? null,
    title: ORDER_RELEASE_LABELS.title,
    redelivery: false,
    lockedWarehouseId: null,
    suggestedWarehouseId: plan?.warehouseId ?? null,
    hideBatchField: false,
    batchId: undefined,
    blocked: plan?.blockedBy ? blockedMessage(plan.blockedBy) : null,
  };
  if (!plan) return base;
  const receipts = plan.receiptNumbers.join(", ");
  switch (plan.kind) {
    case "BATCH":
      return { ...base, title: P.titles.BATCH(plan.batchSeq) };
    case "REDELIVERY":
      return {
        ...base,
        title: P.titles.REDELIVERY(receipts),
        redelivery: true,
        lockedWarehouseId: plan.warehouseId,
        hideBatchField: true,
        batchId: plan.deliveryBatchId ?? undefined,
      };
    case "REDELIVERY_WITH_NEXT_BATCH":
      return {
        ...base,
        title: P.titles.REDELIVERY_WITH_NEXT_BATCH(plan.batchSeq, receipts),
        redelivery: true,
        hideBatchField: true,
        batchId: plan.deliveryBatchId ?? undefined,
      };
    default:
      return base;
  }
}
