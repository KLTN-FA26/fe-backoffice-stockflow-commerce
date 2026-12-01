/** Duyệt giá xe vượt ngân sách — hàm thuần cho hiển thị và tham số danh sách. */

import {
  FREIGHT_OVERRUN_REVIEW_STATUS,
  FREIGHT_OVERRUN_REVIEW_STATUSES,
} from "@/constants/statuses";

import { formatRatePercent } from "@/lib/format/number";

import type { FreightOverrunReviewStatus } from "@/constants/statuses";
import type { FreightOverrunReview } from "./types";

const DASH = "—";

/**
 * Giá trị `?status=` của danh sách. Mặc định (vắng) = REQUESTED — đúng tập mà ô "Chuyến xe chờ duyệt vượt ngân sách" của
 * "Việc của bạn" đếm (`status=REQUESTED`); `ALL` = mọi trạng thái (không gửi `status`).
 */
export const FREIGHT_OVERRUN_ALL = "ALL";
export const FREIGHT_OVERRUN_STATUS_FILTERS = [
  ...FREIGHT_OVERRUN_REVIEW_STATUSES,
  FREIGHT_OVERRUN_ALL,
] as const;
export type FreightOverrunStatusFilter = (typeof FREIGHT_OVERRUN_STATUS_FILTERS)[number];
export const FREIGHT_OVERRUN_DEFAULT_FILTER: FreightOverrunStatusFilter =
  FREIGHT_OVERRUN_REVIEW_STATUS.REQUESTED;

/** Trạng thái gửi BE của bộ lọc: `ALL` → vắng (BE trả mọi trạng thái). */
export function statusParam(
  filter: FreightOverrunStatusFilter,
): FreightOverrunReviewStatus | undefined {
  return filter === FREIGHT_OVERRUN_ALL ? undefined : filter;
}

/** "30,68%" — vắng khi ngân sách bằng 0 (BE không tính được %). */
export function overrunText(review: Pick<FreightOverrunReview, "overrunPercent">): string {
  return review.overrunPercent == null ? DASH : formatRatePercent(review.overrunPercent);
}

/** "Xe tải 5 tấn" (tên) hoặc mã loại xe; vắng → "—". */
export function vehicleText(
  review: Pick<FreightOverrunReview, "vehicleTypeName" | "vehicleTypeCode">,
): string {
  return review.vehicleTypeName ?? review.vehicleTypeCode ?? DASH;
}

/** Người xem là người gửi yêu cầu (bốn mắt, VC-12). */
export function isRequestedBy(
  review: Pick<FreightOverrunReview, "requestedBy">,
  userId: string | null,
): boolean {
  return !!userId && review.requestedBy === userId;
}
