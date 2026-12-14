/**
 * Phần 8 — mutation + invalidation. Lựa chọn của khách / khách đổi ý đổi phần hoàn của đơn (4 số), khoản trừ, điều kiện
 * tự hoàn tất / đóng của đơn (TT-14: còn phải hoàn = 0) và cột "khoản trừ còn lại" của công nợ (TT-12). Phiếu đối trừ
 * đổi thêm đợt và phiếu thu như mọi phiếu.
 */

import { PAYABLE_LABELS, CUSTOMER_CREDIT_LABELS } from "@/constants/labels-payment-credit";
import { createMutation } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { recordOffsetReceipt } from "./api";
import { choosePayable, convertCreditToRefund } from "./credit-api";
import { creditKeys, payableKeys } from "./credit-queries";
import { CREDIT_STALE_CODES } from "./credit-errors";
import { installmentKeys, receiptKeys, receivableKeys, refundKeys } from "./queries";

const MONEY_INVALIDATION = [
  payableKeys.all,
  creditKeys.all,
  refundKeys.all,
  receivableKeys.all,
  QUERY_ROOTS.orders,
] as const;

function creditMutation<TInput, TResult>(
  fn: (input: TInput) => Promise<TResult>,
  successMessage: string,
  invalidate: readonly (readonly string[])[],
) {
  return withStaleRefetch(
    createMutation<TInput, TResult>(fn, { invalidate, successMessage, showErrorToast: false }),
    invalidate,
    CREDIT_STALE_CODES,
  );
}

export const useChoosePayable = creditMutation(
  choosePayable,
  PAYABLE_LABELS.dialog.success,
  MONEY_INVALIDATION,
);

export const useConvertCreditToRefund = creditMutation(
  convertCreditToRefund,
  CUSTOMER_CREDIT_LABELS.conversion.success,
  MONEY_INVALIDATION,
);

/** Phiếu đối trừ: như phiếu thu (đợt, đơn, phiếu) + khoản trừ. Thông báo do nơi gọi (`useRecordedReceipt`). */
export const useRecordOffsetReceipt = creditMutation(recordOffsetReceipt, "", [
  ...MONEY_INVALIDATION,
  receiptKeys.all,
  installmentKeys.all,
]);
