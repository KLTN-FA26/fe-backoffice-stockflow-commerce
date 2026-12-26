/**
 * Ca giao thất bại — mutation hooks (P7: `…/decisions`, `…/withdrawal`; docs 17 §4.15 bước 64–67) + đóng phần thất lạc
 * (Q-12) + ghi hoàn phí giao lại (D58 §2.L).
 *
 * Mọi quyết định trên ca đổi: các ca của đơn, lịch giao (cờ "Giao thất bại — chờ xử lý" của đợt, BR-42), thẻ giao thiếu —
 * đều dưới `orderKeys.all` — và ô đếm của hàng việc Sale. Giao lại / giữ hàng / chấm dứt còn đổi hàng giữ cho ca (tồn,
 * giữ chỗ) và task lấy hàng. `showErrorToast: false`: hộp thoại map lỗi theo `error.code`.
 */

import {
  FAILURE_CASE_LABELS,
  LOST_SHIPMENT_CLOSURE_LABELS,
  REDELIVERY_REFUND_LABELS,
  SHARED_QUERY_ROOTS,
} from "@/constants";
import { DASHBOARD_QUERY_KEYS } from "@/constants/dashboard";
import { createMutation } from "@/lib/api/query-factory";
import { RESERVATION_CHANGE_INVALIDATIONS } from "@/lib/api/shared-query-keys";
import { usePermissionChecker } from "@/lib/auth";
import { formatMoney } from "@/lib/format";
import { toast } from "@/components/shared/Toast";

import { recordFeeRefund } from "./delivery-failure-api";
import {
  redeliveryAction,
  redeliveryToastId,
  terminationAction,
  terminationToastId,
} from "./delivery-failure-next-step";
import { decideFailureCase, withdrawFailureDecision } from "./failure-case-api";
import { isRedeliveryDecision } from "./failure-case-lifecycle";
import { closeLostShipment } from "./lost-closure-api";
import { ORDER_CHANGE_INVALIDATIONS, orderKeys } from "./queries";

import type { RecordFeeRefundInput } from "./delivery-failure-api";
import type { DeliveryFailureCase } from "./delivery-failure-schemas";
import type { DecideFailureCaseInput, WithdrawFailureDecisionInput } from "./failure-case-api";
import type { LostClosureInput } from "./lost-closure-api";
import type { Order } from "./types";

/** Quyết định trên ca: đơn + ca + lịch giao + đợt thanh toán (phí giao lại, chấm dứt) + ô đếm + tồn / giữ chỗ + task lấy hàng. */
const CASE_DECISION_INVALIDATIONS = [
  ...ORDER_CHANGE_INVALIDATIONS,
  [DASHBOARD_QUERY_KEYS.count],
  ...RESERVATION_CHANGE_INVALIDATIONS,
  [SHARED_QUERY_ROOTS.fulfillmentTasks],
] as const;

const useDecideFailureCaseBase = createMutation<DecideFailureCaseInput, DeliveryFailureCase>(
  decideFailureCase,
  { invalidate: [...CASE_DECISION_INVALIDATIONS], showErrorToast: false },
);

/**
 * Ghi quyết định. Toast thành công có nút việc kế tiếp: giao lại → "Đợt chờ xuất kho →" cho người release được (bước 67:
 * Quản lý kho release shipment giao lại); chấm dứt → "Hoàn tiền →" (phí huỷ trừ vào tiền đã trả, bước 64).
 */
export function useDecideFailureCase(options?: Parameters<typeof useDecideFailureCaseBase>[0]) {
  const can = usePermissionChecker();
  return useDecideFailureCaseBase({
    ...options,
    onSuccess: (failure, variables, ...rest) => {
      const decision = variables.body.decision;
      const action = isRedeliveryDecision(decision)
        ? redeliveryAction(failure, can)
        : decision === "TERMINATE"
          ? terminationAction([failure], true, can)
          : undefined;
      toast.success(FAILURE_CASE_LABELS.dialog.success, undefined, {
        id:
          decision === "TERMINATE"
            ? terminationToastId(failure.orderId)
            : redeliveryToastId(failure.caseId),
        action,
      });
      options?.onSuccess?.(failure, variables, ...rest);
    },
  });
}

export const useWithdrawFailureDecision = createMutation<
  WithdrawFailureDecisionInput,
  DeliveryFailureCase
>(withdrawFailureDecision, {
  invalidate: [...CASE_DECISION_INVALIDATIONS],
  successMessage: FAILURE_CASE_LABELS.withdraw.success,
  showErrorToast: false,
});

/** The recorded fee leaves the list and the accountant's work queue; the order's own refund is another figure, untouched. */
export const useRecordFeeRefund = createMutation<RecordFeeRefundInput, DeliveryFailureCase>(
  recordFeeRefund,
  {
    invalidate: [orderKeys.all, [DASHBOARD_QUERY_KEYS.count]],
    showErrorToast: false,
    onSuccess: (_failure, { amount }) =>
      toast.success(REDELIVERY_REFUND_LABELS.success(formatMoney(amount))),
  },
);

export const useCloseLostShipment = createMutation<LostClosureInput, Order>(closeLostShipment, {
  invalidate: ORDER_CHANGE_INVALIDATIONS,
  successMessage: LOST_SHIPMENT_CLOSURE_LABELS.success,
  showErrorToast: false,
});
