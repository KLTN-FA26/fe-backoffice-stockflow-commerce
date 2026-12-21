/**
 * Yêu cầu xin giá — mutations + invalidation. Một yêu cầu đổi trạng thái thì đổi cả hàng việc (dashboard, trợ lý), hộp
 * yêu cầu của khách (chốt đóng yêu cầu thiết kế), chat (thẻ QUOTE_REQUEST hiện số yêu cầu) và báo giá (lập báo giá).
 * Dữ liệu cũ (409 STATE_INVALID / OPTIMISTIC_LOCK) tải lại trước; câu lỗi do màn hiện (`showErrorToast: false`).
 */

import { ASSISTANT_QUERY_ROOT } from "@/constants/assistant";
import { DASHBOARD_QUERY_KEYS } from "@/constants/dashboard";
import { PRICING_REQUEST_LABELS } from "@/constants/labels-pricing-request";
import { createMutation } from "@/lib/api/query-factory";
import { costingKeys } from "@/features/cost-sheet";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import {
  createPricingRequest,
  drawQuote,
  confirmFeasibility,
  endPricingRequestStep,
  revisePricingRequest,
} from "./api";
import { pricingRequestKeys } from "./queries";

const T = PRICING_REQUEST_LABELS.toasts;
export const PRICING_STALE_CODES = ["PRICING_REQUEST_STATE_INVALID"] as const;
export const PRICING_ROOTS = [
  pricingRequestKeys.all,
  costingKeys.all,
  QUERY_ROOTS.projectQuoteRequests,
  QUERY_ROOTS.chat,
  QUERY_ROOTS.quotes,
  QUERY_ROOTS.orders,
  [DASHBOARD_QUERY_KEYS.count],
  [ASSISTANT_QUERY_ROOT],
] as const;

export function pricingMutation<TInput, TResult>(
  fn: (input: TInput) => Promise<TResult>,
  successMessage?: string,
) {
  return withStaleRefetch(
    createMutation<TInput, TResult>(fn, {
      invalidate: PRICING_ROOTS,
      successMessage,
      showErrorToast: false,
    }),
    [pricingRequestKeys.all],
    PRICING_STALE_CODES,
  );
}

export const useCreatePricingRequest = pricingMutation(createPricingRequest);
export const useRevisePricingRequest = pricingMutation(
  ({ id, body }: { id: string; body: Parameters<typeof revisePricingRequest>[1] }) =>
    revisePricingRequest(id, body),
);
export const useCancelPricingRequest = pricingMutation(
  ({ id, version, reason }: { id: string; version: number; reason: string }) =>
    endPricingRequestStep(id, "cancellation", { version, reason }),
  T.cancelled,
);
export const useReturnRouting = pricingMutation(
  ({ id, version, reason }: { id: string; version: number; reason: string }) =>
    endPricingRequestStep(id, "route-return", { version, reason }),
  T.returned,
);
export const useConfirmFeasibility = pricingMutation(
  ({ id, version, note }: { id: string; version: number; note: string | null }) =>
    confirmFeasibility(id, { version, note }),
);
export const useDrawQuote = pricingMutation((id: string) => drawQuote(id));
