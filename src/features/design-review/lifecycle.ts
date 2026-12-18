/**
 * Vòng đời thiết kế của khách — BE `DesignStatus` / `DesignReviewService` (nhánh feat/design-print-methods), kltn-docs 12
 * BR-06, BR-09, BR-11; bước Sale theo FE-01 §3.1 và luật 9–11:
 *   DRAFT → SALES_REVIEW (khách gửi lượt, tick cam kết quyền hình ảnh; gửi lại sau khi bị trả cũng luôn vào đây)
 *   SALES_REVIEW → PENDING_REVIEW (Sale chuyển duyệt) | DRAFT (Sale trả lại, ghi chú bắt buộc) | DRAFT (khách rút lại)
 *   PENDING_REVIEW → APPROVED (Điều phối sản xuất duyệt: đóng dấu file mô tả thiết kế, sinh SKU riêng, khoá thiết kế)
 *                  | DRAFT (Điều phối trả lại, ghi chú bắt buộc)
 *   APPROVED → ARCHIVED ; ARCHIVED: trạng thái cuối.
 * UI-only — Backend phải re-check (`@RequiresPermission design-designs:APPROVE`, `requirePending`).
 */

import {
  DESIGN_REVIEW_LABELS,
  DESIGN_SALES_REVIEW_LABELS,
  DESIGN_SALES_REVIEW_PERMISSIONS,
} from "@/constants";

import { isDecidable } from "./selectors";

import type { DesignRoundState, DesignStatus } from "@/constants";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { Design } from "./types";

export const DESIGN_TRANSITIONS: Readonly<Record<DesignStatus, readonly DesignStatus[]>> = {
  DRAFT: ["SALES_REVIEW"],
  SALES_REVIEW: ["PENDING_REVIEW", "DRAFT"],
  PENDING_REVIEW: ["APPROVED", "DRAFT"],
  APPROVED: ["ARCHIVED"],
  ARCHIVED: [],
};

export type ReviewActionCode = "approve" | "return";

export interface ReviewAction {
  code: ReviewActionCode;
  label: string;
}

/** Duyệt / Trả lại chỉ khi thiết kế đang chờ duyệt và có quyền APPROVE; còn lại chỉ xem. */
export function allowedReviewActions(
  design: Pick<Design, "status">,
  can: (code: PermissionCode) => boolean,
): readonly ReviewAction[] {
  if (!isDecidable(design, can)) return [];
  return [
    { code: "approve", label: DESIGN_REVIEW_LABELS.approve },
    { code: "return", label: DESIGN_REVIEW_LABELS.return },
  ];
}

export type SalesActionCode = "forward" | "return";

export interface SalesAction {
  code: SalesActionCode;
  label: string;
}

/**
 * Thao tác của Sale trên một bản trong lượt (FE-01 §3.1, luật 10–11): chỉ bản còn `SALES_REVIEW` và người có
 * `design-sales-reviews:APPROVE` mới chuyển duyệt hoặc trả lại được (ghi chú bắt buộc, FE-01 luật 9); bản đã chuyển /
 * trả / rút chỉ xem.
 * UI-only — Backend phải re-check (`@RequiresPermission design-sales-reviews:APPROVE`, `DESIGN_NOT_IN_SALES_REVIEW`).
 */
export function allowedSalesActions(
  roundState: DesignRoundState | null,
  hasDesign: boolean,
  can: (code: PermissionCode) => boolean,
): readonly SalesAction[] {
  if (roundState !== "SALES_REVIEW" || !hasDesign) return [];
  if (!can(DESIGN_SALES_REVIEW_PERMISSIONS.approve)) return [];
  return [
    { code: "forward", label: DESIGN_SALES_REVIEW_LABELS.forward },
    { code: "return", label: DESIGN_REVIEW_LABELS.return },
  ];
}
