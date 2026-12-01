/**
 * Shipping — gửi / rút yêu cầu duyệt vượt ngân sách (VC-12). Thành công làm mới ngân sách chuyến và hàng chờ duyệt (cùng
 * root `freight-overruns`). Hộp thoại hiện lỗi inline (không toast lỗi); lỗi dữ liệu cũ (yêu cầu đã có / đã quyết) tải lại
 * ngân sách chuyến để khối hiện đúng trạng thái.
 */

import { FREIGHT_TOAST_MESSAGES as T } from "@/constants/labels-freight";

import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { requestFreightOverrun, withdrawFreightOverrun } from "./freight-api";
import { freightKeys } from "./freight-queries";

import type { RequestFreightOverrunInput, WithdrawFreightOverrunInput } from "./freight-api";
import type { FreightOverrunReview } from "./types";

/** Mã cho biết khối ngân sách đang hiện đã cũ. */
const STALE_CODES = [
  "OPTIMISTIC_LOCK",
  "FREIGHT_OVERRUN_REVIEW_PENDING",
  "FREIGHT_OVERRUN_REVIEW_NOT_PENDING",
  "FREIGHT_OVERRUN_NOT_NEEDED",
] as const;

export const useRequestFreightOverrun = withStaleRefetch(
  createMutation<RequestFreightOverrunInput, FreightOverrunReview>(requestFreightOverrun, {
    invalidate: [freightKeys.all],
    successMessage: T.requested,
    showErrorToast: false,
  }),
  [freightKeys.all],
  STALE_CODES,
);

export const useWithdrawFreightOverrun = withStaleRefetch(
  createMutation<WithdrawFreightOverrunInput, FreightOverrunReview>(withdrawFreightOverrun, {
    invalidate: [freightKeys.all],
    successMessage: T.withdrawn,
    showErrorToast: false,
  }),
  [freightKeys.all],
  STALE_CODES,
);
