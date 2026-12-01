/**
 * Yêu cầu duyệt giá xe vượt ngân sách — vòng đời + action-gating (QUYET-DINH VC-12; HOP-DONG-API §2.3
 * `ck_freight_overrun_review_status`, §3.4 F6–F8):
 *   Điều phối gửi → REQUESTED ─(Quản lý kinh doanh duyệt)→ APPROVED
 *                            ─(Quản lý kinh doanh từ chối, có lý do)→ REJECTED
 *                            ─(Điều phối rút, ở hộp đặt xe)→ WITHDRAWN
 * Ba trạng thái sau là kết thúc. UI-only — Backend phải re-check (quyền `fulfillment-freight-overruns:APPROVE`; người duyệt
 * khác người gửi — FREIGHT_OVERRUN_REVIEW_SELF, `ck_freight_overrun_review_four_eyes`; chỉ yêu cầu còn chờ —
 * FREIGHT_OVERRUN_REVIEW_NOT_PENDING).
 */

import { FREIGHT_OVERRUN_PERMISSIONS } from "@/constants/permissions";
import { FREIGHT_OVERRUN_REVIEW_STATUS as S } from "@/constants/statuses";

import type { PermissionCode } from "@/lib/auth";
import type { FreightOverrunReviewReadStatus } from "./types";

export const FREIGHT_OVERRUN_TRANSITIONS = {
  REQUESTED: [S.APPROVED, S.REJECTED, S.WITHDRAWN],
  APPROVED: [],
  REJECTED: [],
  WITHDRAWN: [],
  UNKNOWN: [],
} as const satisfies Record<
  FreightOverrunReviewReadStatus,
  readonly FreightOverrunReviewReadStatus[]
>;

export type FreightOverrunAction = "approve" | "reject";

/**
 * Nút trên chi tiết yêu cầu. Duyệt / từ chối: yêu cầu còn chờ, người xem giữ quyền APPROVE và KHÔNG phải người gửi (VC-12
 * bốn mắt — System Admin giữ mọi quyền nhưng vẫn không tự duyệt yêu cầu của mình, §8 O-11). Rút yêu cầu là việc của Điều
 * phối ở hộp đặt xe, không ở đây.
 */
export function allowedFreightOverrunActions(
  status: FreightOverrunReviewReadStatus,
  can: (code: PermissionCode) => boolean,
  context: { requestedByMe: boolean },
): FreightOverrunAction[] {
  const next: readonly FreightOverrunReviewReadStatus[] = FREIGHT_OVERRUN_TRANSITIONS[status];
  if (!next.includes(S.APPROVED) || context.requestedByMe) return [];
  // Backend phải re-check (fulfillment-freight-overruns:APPROVE, VC-12)
  return can(FREIGHT_OVERRUN_PERMISSIONS.approve) ? ["approve", "reject"] : [];
}
