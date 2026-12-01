/**
 * Duyệt / từ chối giá xe vượt ngân sách (VC-12) — invalidation theo root `freight-overruns`: hàng chờ, chi tiết và ngân sách
 * chuyến trên hộp đặt xe của Điều phối cùng làm mới. Quyết định không đổi chuyến xe (chuyến vẫn PLANNED tới khi đặt) nên
 * không invalidate chuyến. Lỗi hiện trong hộp thoại (không toast); dữ liệu cũ (đã quyết / phiên bản đổi) → tải lại.
 */

import { FREIGHT_ERROR_MESSAGES, FREIGHT_TOAST_MESSAGES as T } from "@/constants/labels-freight";

import { apiErrorMessage } from "@/lib/api/error-message";
import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { approveFreightOverrun, rejectFreightOverrun } from "./api";
import { freightOverrunKeys } from "./queries";

import type { FreightOverrunReview } from "./types";

const STALE_CODES = ["OPTIMISTIC_LOCK", "FREIGHT_OVERRUN_REVIEW_NOT_PENDING"] as const;

function decisionMutation<TInput>(
  fn: (input: TInput) => Promise<FreightOverrunReview>,
  successMessage: string,
) {
  return withStaleRefetch(
    createMutation<TInput, FreightOverrunReview>(fn, {
      invalidate: [freightOverrunKeys.all],
      successMessage,
      showErrorToast: false,
    }),
    [freightOverrunKeys.all],
    STALE_CODES,
  );
}

export const useApproveFreightOverrun = decisionMutation(approveFreightOverrun, T.approved);
export const useRejectFreightOverrun = decisionMutation(rejectFreightOverrun, T.rejected);

/** Câu theo `errorCode` (HOP-DONG-API §3.1); mã chung lấy câu chung. */
export function freightOverrunErrorMessage(error: unknown): string {
  return apiErrorMessage(error, FREIGHT_ERROR_MESSAGES);
}
