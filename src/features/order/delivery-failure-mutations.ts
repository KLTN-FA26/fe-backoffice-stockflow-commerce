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

import { cancelUndelivered } from "./delivery-failure-api";
import { deliveryFailureKeys } from "./delivery-failure-queries";
import { closeLostShipment } from "./lost-closure-api";
import { orderKeys } from "./queries";
import { decideRedelivery, suggestRedeliveryFee, withdrawRedelivery } from "./redelivery-api";

import type { CancelUndeliveredInput } from "./delivery-failure-api";
import type { DeliveryFailureCase } from "./delivery-failure-schemas";
import type { LostClosureInput } from "./lost-closure-api";
import type {
  DecideRedeliveryInput,
  SuggestRedeliveryFeeInput,
  WithdrawRedeliveryInput,
} from "./redelivery-api";
import type { RedeliveryFeeSuggestion } from "./redelivery-schemas";
import type { Order } from "./types";

/** Quyết định trên ca: đơn + ca + lịch giao + ô đếm + tồn / giữ chỗ + task lấy hàng. */
const CASE_DECISION_INVALIDATIONS = [
  orderKeys.all,
  [DASHBOARD_QUERY_KEYS.count],
  ...RESERVATION_CHANGE_INVALIDATIONS,
  [SHARED_QUERY_ROOTS.fulfillmentTasks],
] as const;

export const useCancelUndelivered = createMutation<CancelUndeliveredInput, DeliveryFailureCase[]>(
  cancelUndelivered,
  {
    invalidate: [...CASE_DECISION_INVALIDATIONS],
    successMessage: DELIVERY_FAILURE_LABELS.cancel.success,
    showErrorToast: false,
  },
);

export const useDecideRedelivery = createMutation<DecideRedeliveryInput, DeliveryFailureCase>(
  decideRedelivery,
  {
    invalidate: [...CASE_DECISION_INVALIDATIONS],
    successMessage: REDELIVERY_LABELS.decide.success,
    showErrorToast: false,
  },
);

export const useWithdrawRedelivery = createMutation<WithdrawRedeliveryInput, DeliveryFailureCase>(
  withdrawRedelivery,
  {
    invalidate: [...CASE_DECISION_INVALIDATIONS],
    successMessage: REDELIVERY_LABELS.withdraw.success,
    showErrorToast: false,
  },
);

/** Gợi ý phí ghi một dòng lịch sử mỗi lần gọi → chỉ tải lại lịch sử gợi ý; không toast (kết quả hiện cạnh ô phí). */
export const useSuggestRedeliveryFee = createMutation<
  SuggestRedeliveryFeeInput,
  RedeliveryFeeSuggestion
>(suggestRedeliveryFee, {
  invalidate: [deliveryFailureKeys.feeSuggestionsAll],
  showErrorToast: false,
});

export const useCloseLostShipment = createMutation<LostClosureInput, Order>(closeLostShipment, {
  invalidate: [orderKeys.all],
  successMessage: LOST_SHIPMENT_CLOSURE_LABELS.success,
  showErrorToast: false,
});
