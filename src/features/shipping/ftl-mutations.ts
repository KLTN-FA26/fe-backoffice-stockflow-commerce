/**
 * Shipping — mutations chuyến nguyên xe (BE PR #162): đặt xe, tài xế, huỷ đặt xe, ghi mốc hành trình.
 * Dùng chung bộ bọc cache của `mutations.ts` (response ghi thẳng vào cache chi tiết chuyến). Mỗi thao tác
 * đổi trạng thái xe của kế hoạch → invalidate cả danh sách chuyến và kế hoạch xếp xe.
 */

import { TOAST_MESSAGES } from "@/constants";
import { createMutation } from "@/lib/api/query-factory";

import {
  bookLoad,
  cancelLoadBooking,
  recordDriver,
  recordTrackingMilestone,
} from "./ftl-api";
import { LOAD_LIST_KEY, LOAD_PLAN_ROOT_KEY, toastIfStale, withLoadCache } from "./mutations";

import type {
  BookLoadInput,
  CancelBookingInput,
  Load,
  RecordDriverInput,
  RecordMilestoneInput,
} from "./types";

const T = TOAST_MESSAGES.shipping;
const INVALIDATE = [LOAD_LIST_KEY, LOAD_PLAN_ROOT_KEY];

/** Hộp thoại đặt xe hiện lỗi inline; lỗi dữ liệu cũ vẫn toast (hộp thoại có thể đóng ngay khi tải lại). */
export const useBookLoad = withLoadCache(
  createMutation<BookLoadInput, Load>(bookLoad, {
    invalidate: INVALIDATE,
    successMessage: T.booked,
    showErrorToast: false,
    onError: toastIfStale,
  }),
  (input) => input.loadId,
);

/**
 * Nhập tài xế (WF4-DRIVER): hộp thoại hiện lỗi inline; lỗi dữ liệu cũ vẫn toast. Gọi từ hộp thoại bàn giao thì mức hook không
 * đặt `successMessage` ở đây — hộp thoại riêng tự toast.
 */
export const useRecordDriver = withLoadCache(
  createMutation<RecordDriverInput, Load>(recordDriver, {
    invalidate: INVALIDATE,
    showErrorToast: false,
    onError: toastIfStale,
  }),
  (input) => input.loadId,
);

export const useCancelLoadBooking = withLoadCache(
  createMutation<CancelBookingInput, Load>(cancelLoadBooking, {
    invalidate: INVALIDATE,
    successMessage: T.bookingCancelled,
    showErrorToast: false,
    onError: toastIfStale,
  }),
  (input) => input.loadId,
);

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
