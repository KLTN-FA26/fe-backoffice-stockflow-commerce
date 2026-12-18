/** Đổi phương án — mutations (HOP-DONG-API 18/12 §5). Cùng bộ invalidation với yêu cầu xin giá. */

import { ROUTE_CHANGE_LABELS } from "@/constants/labels-pricing-request-form";

import { pricingMutation } from "./mutations";
import {
  askRouteChange,
  costRouteChange,
  decideRouteChange,
  type AskRouteChangeBody,
  type CostRouteChangeBody,
} from "./route-change-api";

const T = ROUTE_CHANGE_LABELS.toasts;

export const useAskRouteChange = pricingMutation(
  ({ pricingRequestId, body }: { pricingRequestId: string; body: AskRouteChangeBody }) =>
    askRouteChange(pricingRequestId, body),
  T.asked,
);
export const useCostRouteChange = pricingMutation(
  ({ id, body }: { id: string; body: CostRouteChangeBody }) => costRouteChange(id, body),
);
export const useApproveRouteChange = pricingMutation(
  ({ id, version, note }: { id: string; version: number; note?: string }) =>
    decideRouteChange(id, "approval", { version, ...(note ? { note } : {}) }),
  T.approved,
);
export const useRejectRouteChange = pricingMutation(
  ({ id, version, reason }: { id: string; version: number; reason: string }) =>
    decideRouteChange(id, "rejection", { version, reason }),
  T.rejected,
);
export const useWithdrawRouteChange = pricingMutation(
  ({ id, version, reason }: { id: string; version: number; reason: string }) =>
    decideRouteChange(id, "withdrawal", { version, reason }),
  T.withdrawn,
);
