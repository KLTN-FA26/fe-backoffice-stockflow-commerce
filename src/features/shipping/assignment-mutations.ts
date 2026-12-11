/**
 * Shipping — mutations phân xe & tài xế / bỏ phân xe (hợp đồng P2; docs 09 BR-42, BR-49). Response là chuyến mới nhất → ghi
 * thẳng vào cache chi tiết (`withLoadCache`). Phân / bỏ phân đổi trạng thái chuyến (PLANNED ↔ ASSIGNED) nên làm mới danh sách
 * chuyến, kế hoạch xếp xe (trạng thái xe của kế hoạch), ứng viên + lịch sử phân xe (dưới `loadKeys.all`). Hộp thoại hiện lỗi
 * inline; lỗi dữ liệu cũ vẫn toast.
 */

import { TOAST_MESSAGES } from "@/constants";
import { createMutation } from "@/lib/api/query-factory";

import { assignLoad, unassignLoad } from "./assignment-api";
import { LOAD_PLAN_ROOT_KEY, toastIfStale, withLoadCache } from "./mutations";
import { loadKeys } from "./queries";

import type { AssignLoadInput, Load, UnassignLoadInput } from "./types";

const T = TOAST_MESSAGES.shipping;
const INVALIDATE = [loadKeys.all, LOAD_PLAN_ROOT_KEY];

/** Phân xe & tài xế (PLANNED → ASSIGNED). */
export const useAssignLoad = withLoadCache(
  createMutation<AssignLoadInput, Load>(assignLoad, {
    invalidate: INVALIDATE,
    successMessage: T.assigned,
    showErrorToast: false,
    onError: toastIfStale,
  }),
  (input) => input.loadId,
);

/** Đổi xe / tài xế khi chuyến đang ASSIGNED: cùng endpoint, toast nhắc in lại bộ chứng từ (BR-37). */
export const useReassignLoad = withLoadCache(
  createMutation<AssignLoadInput, Load>(assignLoad, {
    invalidate: INVALIDATE,
    successMessage: T.reassigned,
    showErrorToast: false,
    onError: toastIfStale,
  }),
  (input) => input.loadId,
);

/** Bỏ phân xe (ASSIGNED → PLANNED, có lý do). */
export const useUnassignLoad = withLoadCache(
  createMutation<UnassignLoadInput, Load>(unassignLoad, {
    invalidate: INVALIDATE,
    successMessage: T.unassigned,
    showErrorToast: false,
    onError: toastIfStale,
  }),
  (input) => input.loadId,
);
