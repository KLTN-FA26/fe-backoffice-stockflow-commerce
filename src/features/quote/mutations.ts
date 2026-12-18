/**
 * Báo giá — mutations + invalidation map (api-conventions §2.3).
 * - Mọi thao tác → `quoteKeys.all`.
 * - Tạo đơn từ báo giá tạo đơn Nháp (chưa giữ hàng, plan A5) → thêm root `orders`.
 * - Thêm / sửa địa chỉ giao trên báo giá (VC-7): mutation dùng chung `lib/references/customer-address-save`.
 * - Lỗi dữ liệu cũ (OPTIMISTIC_LOCK, chuyển trạng thái sai, hết hạn, trạng thái duyệt giá đã đổi) → tải lại báo giá,
 *   không tự gửi lại.
 */

import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants";
import { QUOTE_MERGE_LABELS } from "@/constants/labels-quote-amendment";
import { QUOTE_DEAL_LABELS, QUOTE_DEAL_PRICING_REQUESTS_ROOT } from "@/constants/labels-quote-deal";
import { QUOTE_WITHDRAWAL_LABELS } from "@/constants/labels-quote-project";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";
import { toast } from "@/components/shared/Toast";

import {
  cancelQuote,
  convertQuote,
  reviseQuote,
  sendQuote,
  updateQuote,
  withdrawQuote,
} from "./api";
import { absorbMergeAsk, declineMergeAsk } from "./amendment-api";
import { drawQuote, rebaseQuote } from "./quote-deal-api";
import { QUOTE_STALE_CODES } from "./errors";
import { quoteKeys } from "./queries";

import type { Quote, QuoteFormOutput } from "./types";

const STALE = [quoteKeys.all] as const;
const T = QUOTE_PRICE_REVIEW_LABELS.toast;

function staff<TInput>(
  fn: (input: TInput) => Promise<Quote>,
  successMessage: string | ((quote: Quote) => string),
  extraInvalidate: readonly (readonly string[])[] = [],
) {
  return withStaleRefetch(
    createMutation<TInput, Quote>(fn, {
      invalidate: [quoteKeys.all, ...extraInvalidate],
      ...(typeof successMessage === "string"
        ? { successMessage }
        : { onSuccess: (quote: Quote) => toast.success(successMessage(quote)) }),
      showErrorToast: false,
    }),
    STALE,
    QUOTE_STALE_CODES,
  );
}

/** §6.1: the pricing request turns QUOTED, so its lists are asked again too. */
export const useDrawQuote = staff(drawQuote, QUOTE_DEAL_LABELS.drawn, [
  QUOTE_DEAL_PRICING_REQUESTS_ROOT,
]);
/** §6.3: the draft takes the newer revision of its request. */
export const useRebaseQuote = staff(rebaseQuote, QUOTE_DEAL_LABELS.rebased, [
  QUOTE_DEAL_PRICING_REQUESTS_ROOT,
]);
export const useUpdateQuote = staff<{ id: string; version: number; values: QuoteFormOutput }>(
  updateQuote,
  "Đã lưu báo giá.",
);
/** 14 BR-10: BE có thể giữ báo giá ở nháp chờ duyệt giá thay vì gửi khách — câu báo theo response. */
export const useSendQuote = staff(sendQuote, (quote) =>
  quote.status === "DRAFT" && quote.priceReviewPending ? T.sentForApproval : T.sentToCustomer,
);
export const useReviseQuote = staff(reviseQuote, "Đã mở bản sửa của báo giá.");
export const useCancelQuote = staff(cancelQuote, "Đã huỷ báo giá.");
/** Flow audit 2026-12-03 §3.3: SENT → DRAFT (bản mới), lý do khách đọc được. */
export const useWithdrawQuote = staff(withdrawQuote, QUOTE_WITHDRAWAL_LABELS.success);
export const useConvertQuote = staff(convertQuote, "Đã tạo đơn Nháp từ báo giá.", [
  QUERY_ROOTS.orders,
]);

/**
 * Flow audit 2026-12-03 §4.4, §4.5: gộp / từ chối yêu cầu gộp của khách — hộp yêu cầu báo giá đổi trạng thái gộp. Gộp vào
 * báo giá đã thành đơn thì BE trả báo giá bổ sung (số khác) → câu báo nêu số đó; đơn cũng đổi (báo giá bổ sung mới).
 */
export const useAbsorbMergeAsk = staff(
  absorbMergeAsk,
  (quote) =>
    quote.supplement?.kind === "SUPPLEMENT"
      ? QUOTE_MERGE_LABELS.absorbedIntoSupplement(quote.quoteNumber)
      : QUOTE_MERGE_LABELS.absorbed,
  [QUERY_ROOTS.projectQuoteRequests, QUERY_ROOTS.orders],
);
export const useDeclineMergeAsk = staff(declineMergeAsk, QUOTE_MERGE_LABELS.declined, [
  QUERY_ROOTS.projectQuoteRequests,
  // Q3: declining the last ask clears ContractView.mergeAskPending and enables sending/signing again.
  QUERY_ROOTS.orders,
]);
