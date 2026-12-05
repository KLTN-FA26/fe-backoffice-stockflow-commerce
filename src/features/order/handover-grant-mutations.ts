/**
 * Cho giao trước / huỷ cho phép (K5). Đổi: nhật ký cho phép, lịch giao của đơn (cổng bàn giao của đợt, dưới
 * `orderKeys.all`) và chuyến xe (lý do chặn bàn giao trên chuyến). Không đổi tiền nên không làm mới đợt thanh toán.
 * `showErrorToast: false`: lỗi hiện ngay ở hộp thoại / cạnh nút, nguyên câu BE.
 */

import { SHARED_QUERY_ROOTS } from "@/constants";
import { createMutation } from "@/lib/api/query-factory";
import { handoverGrantKeys } from "@/lib/references/handover-grants";

import { grantHandover, revokeHandover } from "./handover-grant-api";
import { orderKeys } from "./queries";

const HANDOVER_GRANT_INVALIDATIONS = [
  handoverGrantKeys.all,
  orderKeys.all,
  [SHARED_QUERY_ROOTS.fulfillmentLoads],
] as const;

export const useGrantHandover = createMutation(grantHandover, {
  invalidate: HANDOVER_GRANT_INVALIDATIONS,
  showErrorToast: false,
});

export const useRevokeHandover = createMutation(revokeHandover, {
  invalidate: HANDOVER_GRANT_INVALIDATIONS,
  showErrorToast: false,
});
