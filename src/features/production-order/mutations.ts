/**
 * Mutation Đơn sản xuất + invalidation (api-conventions §2.3), theo liên kết module trong docs 17:
 * - mọi thao tác đổi chi tiết + danh sách Đơn sản xuất (`production-orders`);
 * - lịch sản xuất + đợt còn thiếu (§4.12) và cờ trễ (tự mở / đóng theo trạng thái, ngày dự kiến — bước 48–49);
 * - đơn bán: gửi đẩy đơn sang Awaiting Stock (§4.3 bước 7), trang đơn hiện Đơn sản xuất của từng dòng;
 * - bảng sức chứa kho nhận: chờ gửi / sắp nhập đổi khi lập, gửi, huỷ (docs 06 §4.6);
 * - phiếu nhập: bàn giao mở phiếu nháp, rút bàn giao huỷ phiếu (docs 17 §4.3 bước 11);
 * - bộ khuôn: bắt đầu sản xuất thì khuôn được làm, hoặc chuyển về xưởng của đơn.
 * Lỗi hiện trong dialog đã map tiếng Việt → tắt toast lỗi mặc định.
 */

import { PRODUCTION_TOAST_MESSAGES as T, SHARED_QUERY_ROOTS } from "@/constants";
import { createMutation } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import {
  acceptProductionOrder,
  cancelProductionOrder,
  changeExpectedCompletion,
  closeProductionOrder,
  editProductionOrder,
  sendProductionOrder,
  startProduction,
} from "./api";
import { isStaleProductionOrderError } from "./errors";
import { handOverCartons, withdrawHandover } from "./handover-api";
import { productionOrderKeys } from "./queries";
import { drawUpMakeUp, drawUpProductionOrder, drawUpReplacement } from "./workshop-choice-api";

const AFFECTED = [
  productionOrderKeys.all,
  [SHARED_QUERY_ROOTS.productionSchedule],
  [SHARED_QUERY_ROOTS.delayAlerts],
  [SHARED_QUERY_ROOTS.salesOrders],
  [SHARED_QUERY_ROOTS.warehouseCapacity],
  [SHARED_QUERY_ROOTS.goodsReceipts],
  QUERY_ROOTS.plateSets,
] as const;

function action<TInput, TResult>(fn: (input: TInput) => Promise<TResult>, successMessage: string) {
  return withStaleRefetch(
    createMutation(fn, { invalidate: AFFECTED, successMessage, showErrorToast: false }),
    AFFECTED,
    isStaleProductionOrderError,
  );
}

export const useDrawUpProductionOrder = action(drawUpProductionOrder, T.drawnUp);
export const useDrawUpMakeUp = action(drawUpMakeUp, T.drawnUp);
export const useDrawUpReplacement = action(drawUpReplacement, T.replacementDrawnUp);
export const useEditProductionOrder = action(editProductionOrder, T.edited);
export const useSendProductionOrder = action(sendProductionOrder, T.sent);
export const useAcceptProductionOrder = action(acceptProductionOrder, T.accepted);
export const useChangeExpectedCompletion = action(changeExpectedCompletion, T.expectedChanged);
export const useStartProduction = action(startProduction, T.productionStarted);
export const useCancelProductionOrder = action(cancelProductionOrder, T.cancelled);
export const useCloseProductionOrder = action(closeProductionOrder, T.closed);
export const useHandOverCartons = action(handOverCartons, T.handedOver);
export const useWithdrawHandover = action(withdrawHandover, T.handoverWithdrawn);
