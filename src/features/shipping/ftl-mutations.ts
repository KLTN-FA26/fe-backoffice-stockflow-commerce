/**
 * Shipping — mutation ghi mốc hành trình (BE #569). Phân xe & tài xế ở `assignment-mutations.ts`.
 * Dùng chung bộ bọc cache của `mutations.ts` (response ghi thẳng vào cache chi tiết chuyến).
 */

import { TOAST_MESSAGES } from "@/constants";
import { createMutation } from "@/lib/api/query-factory";

import { recordTrackingMilestone } from "./ftl-api";
import { LOAD_LIST_KEY, toastIfStale, withLoadCache } from "./mutations";

import type { Load, RecordMilestoneInput } from "./types";

const T = TOAST_MESSAGES.shipping;

/**
 * Ghi mốc hành trình (docs 09 §4.5, BR-36): hộp thoại hiện lỗi inline; lỗi dữ liệu cũ (chuyến chưa rời kho, mốc vừa được ghi
 * ở nơi khác) vẫn toast và tải lại chuyến. Chỉ chuyến này đổi — không làm mới kế hoạch xếp xe, lô giao hay đơn (mốc không
 * đổi trạng thái nào).
 */
export const useRecordTrackingMilestone = withLoadCache(
  createMutation<RecordMilestoneInput, Load>(recordTrackingMilestone, {
    invalidate: [LOAD_LIST_KEY],
    successMessage: T.milestoneRecorded,
    showErrorToast: false,
    onError: toastIfStale,
  }),
  (input) => input.loadId,
);
