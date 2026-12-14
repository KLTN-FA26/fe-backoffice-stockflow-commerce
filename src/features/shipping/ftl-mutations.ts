/**
 * Shipping — mutation nhập thay mốc hành trình (hợp đồng P4, GT-16). Phân xe & tài xế ở `assignment-mutations.ts`.
 * Dùng chung bộ bọc cache của `mutations.ts` (response ghi thẳng vào cache chi tiết chuyến).
 */

import { TOAST_MESSAGES } from "@/constants";
import { createMutation } from "@/lib/api/query-factory";

import { recordJourneyOnBehalf } from "./ftl-api";
import { LOAD_PLAN_ROOT_KEY, toastIfStale, withLoadCache } from "./mutations";
import { loadKeys } from "./queries";

import type { JourneyOnBehalfInput, Load } from "./types";

const T = TOAST_MESSAGES.shipping;

/**
 * Nhập thay mốc (docs 09 §4.5, BR-51, BR-55, GT-16): hộp thoại hiện lỗi inline; lỗi dữ liệu cũ (chuyến đổi ở nơi khác, tài xế vừa
 * bấm cùng mốc) vẫn toast và tải lại chuyến. "Về kho" đổi trạng thái chuyến (COMPLETED) và nhả xe / tài xế (BR-49) → làm mới mọi
 * truy vấn chuyến (danh sách, ứng viên phân xe) và kế hoạch xếp xe.
 */
export const useRecordJourneyOnBehalf = withLoadCache(
  createMutation<JourneyOnBehalfInput, Load>(recordJourneyOnBehalf, {
    invalidate: [loadKeys.all, LOAD_PLAN_ROOT_KEY],
    successMessage: T.journeyRecorded,
    showErrorToast: false,
    onError: toastIfStale,
  }),
  (input) => input.loadId,
);
