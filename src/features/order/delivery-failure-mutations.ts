/**
 * Lô hàng hoàn về — mutation hooks (BE `DeliveryFailureController`, WF-05 GH-1, D58; đóng phần thất lạc Q-12).
 *
 * Mọi quyết định trên ca đổi: đơn (giữ / rời ON_HOLD), các ca của đơn, lịch giao (đợt có hàng hoàn đi kèm) — đều dưới
 * `orderKeys.all` — và ô đếm của hàng việc Sale (`DASHBOARD_QUERY_KEYS.count`, §2.I). Giao lại / rút / chấm dứt còn đổi
 * hàng giữ cho ca (tồn, giữ chỗ) và task lấy hàng. `showErrorToast: false`: hộp thoại map lỗi theo `error.code`.
 */

import {
  DELIVERY_FAILURE_LABELS,
  LOST_SHIPMENT_CLOSURE_LABELS,
  REDELIVERY_LABELS,
  SHARED_QUERY_ROOTS,
} from "@/constants";
import { DASHBOARD_QUERY_KEYS } from "@/constants/dashboard";
import { createMutation } from "@/lib/api/query-factory";
import { RESERVATION_CHANGE_INVALIDATIONS } from "@/lib/api/shared-query-keys";
import { usePermissionChecker } from "@/lib/auth";
import { toast } from "@/components/shared/Toast";

import { cancelUndelivered } from "./delivery-failure-api";
import {
  redeliveryAction,
  redeliveryToastId,
  terminationAction,
  terminationToastId,
} from "./delivery-failure-next-step";
import { closeLostShipment } from "./lost-closure-api";
import { orderKeys } from "./queries";
import { decideRedelivery, withdrawRedelivery } from "./redelivery-api";

import type { CancelUndeliveredInput } from "./delivery-failure-api";
import type { DeliveryFailureCase } from "./delivery-failure-schemas";
import type { LostClosureInput } from "./lost-closure-api";
import type { DecideRedeliveryInput, WithdrawRedeliveryInput } from "./redelivery-api";
import type { Order } from "./types";

/** Quyết định trên ca: đơn + ca + lịch giao + ô đếm + tồn / giữ chỗ + task lấy hàng. */
const CASE_DECISION_INVALIDATIONS = [
  orderKeys.all,
  [DASHBOARD_QUERY_KEYS.count],
  ...RESERVATION_CHANGE_INVALIDATIONS,
  [SHARED_QUERY_ROOTS.fulfillmentTasks],
] as const;

const useCancelUndeliveredBase = createMutation<CancelUndeliveredInput, DeliveryFailureCase[]>(
  cancelUndelivered,
  { invalidate: [...CASE_DECISION_INVALIDATIONS], showErrorToast: false },
);

/**
 * Chấm dứt phần chưa giao. Toast thành công có nút "Tiến độ hoàn tiền →" khi có căn cứ chấm dứt và người dùng vào được
 * màn hoàn tiền (`terminationAction`, docs 17 §4.15 bước 64); đường dẫn dựng ngay lúc này nên nút còn dùng được dù
 * người dùng đã rời trang.
 */
export function useCancelUndelivered(options?: Parameters<typeof useCancelUndeliveredBase>[0]) {
  const can = usePermissionChecker();
  return useCancelUndeliveredBase({
    ...options,
    onSuccess: (cases, variables, ...rest) => {
      const orderId = cases[0]?.orderId ?? variables.orderId;
      toast.success(DELIVERY_FAILURE_LABELS.cancel.success, undefined, {
        id: terminationToastId(orderId),
        action: terminationAction(cases, Boolean(variables.basis), can),
      });
      options?.onSuccess?.(cases, variables, ...rest);
    },
  });
}

const useDecideRedeliveryBase = createMutation<DecideRedeliveryInput, DeliveryFailureCase>(
  decideRedelivery,
  { invalidate: [...CASE_DECISION_INVALIDATIONS], showErrorToast: false },
);

/**
 * Giao lại riêng / giao kèm đợt sau. Toast thành công có nút "Đợt chờ xuất kho →" cho người release được (docs 17 §4.15
 * bước 65: Quản lý kho release chuyến chở hàng hoàn).
 */
export function useDecideRedelivery(options?: Parameters<typeof useDecideRedeliveryBase>[0]) {
  const can = usePermissionChecker();
  return useDecideRedeliveryBase({
    ...options,
    onSuccess: (failure, ...rest) => {
      toast.success(REDELIVERY_LABELS.decide.success, undefined, {
        id: redeliveryToastId(failure.caseId),
        action: redeliveryAction(failure, can),
      });
      options?.onSuccess?.(failure, ...rest);
    },
  });
}

export const useWithdrawRedelivery = createMutation<WithdrawRedeliveryInput, DeliveryFailureCase>(
  withdrawRedelivery,
  {
    invalidate: [...CASE_DECISION_INVALIDATIONS],
    successMessage: REDELIVERY_LABELS.withdraw.success,
    showErrorToast: false,
  },
);

export const useCloseLostShipment = createMutation<LostClosureInput, Order>(closeLostShipment, {
  invalidate: [orderKeys.all],
  successMessage: LOST_SHIPMENT_CLOSURE_LABELS.success,
  showErrorToast: false,
});
