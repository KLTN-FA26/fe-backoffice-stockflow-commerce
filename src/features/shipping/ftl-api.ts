/**
 * Shipping — API chuyến nguyên xe ngoài phân xe (phân xe & tài xế ở `assignment-api.ts`, bàn giao ở `api.ts`, bộ chứng từ / gỡ
 * lô khỏi xe ở `handover-docs-api.ts`). Đặt xe, nhập tài xế, huỷ đặt xe đã bỏ (XR-2, 10/12/2026).
 *
 *   POST /fulfillment/loads/{id}/tracking-milestones  {milestone: PICKED_UP | IN_TRANSIT, reportedAt}  BE #569, docs 09 §4.5:
 *        Quản lý kho ghi mốc hành trình (`fulfillment-tracking-milestones:UPDATE`); chỉ chuyến DISPATCHED, mỗi mốc một lần,
 *        không sửa / xoá → 200 `LoadResponse` kèm `trackingMilestones`; 400 VALIDATION_FAILED (`reportedAt` trước lúc xe rời kho
 *        / ở tương lai), 409 TRACKING_MILESTONE_LOAD_NOT_DISPATCHED / TRACKING_MILESTONE_ALREADY_RECORDED
 */

import { api } from "@/lib/api/client";

import { loadPath } from "./api";
import { beLoadSchema } from "./load-schemas";

import type { Load, RecordMilestoneInput } from "./types";

/** Ghi một mốc hành trình bên vận chuyển vừa báo (BE `POST loads/{id}/tracking-milestones`): `reportedAt` là Instant ISO. */
export async function recordTrackingMilestone({
  loadId,
  milestone,
  reportedAt,
}: RecordMilestoneInput): Promise<Load> {
  const { data } = await api.post<unknown>(`${loadPath(loadId)}/tracking-milestones`, {
    milestone,
    reportedAt,
  });
  return beLoadSchema.parse(data);
}
