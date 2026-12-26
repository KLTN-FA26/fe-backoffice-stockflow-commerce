/**
 * Phần 8 — selector thuần: nhãn số phải trả khách / khoản trừ, và nguồn chọn của phiếu đối trừ (docs 15 §4.2 bước 6c,
 * BR-36): khoản trừ còn mở của cùng khách, đợt hoặc khoản phí (TT-22) của đơn KHÁC đơn nguồn còn nhận tiền.
 */

import {
  CUSTOMER_CREDIT_LABELS,
  OFFSET_RECEIPT_LABELS,
  PAYABLE_LABELS,
} from "@/constants/labels-payment-credit";
import { FEE_INSTALLMENT_SEQ } from "@/constants/payment";
import { formatMoney } from "@/lib/format/money";

import { creditConvertible } from "./credit-lifecycle";
import { installmentTakesMoney } from "./lifecycle";
import { installmentTitle } from "./selectors";

import type { CreditUse, CustomerCredit, CustomerPayable, Installment } from "./types";

export function payableSourceLabel(payable: Pick<CustomerPayable, "sourceLabel" | "sourceKind">) {
  const key = payable.sourceLabel ?? payable.sourceKind;
  // Danh sách khoản trừ của BE chỉ gửi loại nguồn: SETTLEMENT = một lần tính (huỷ / đóng phần còn lại / trả hàng)
  return key === "SETTLEMENT" ? PAYABLE_LABELS.settlementSource : PAYABLE_LABELS.sources[key];
}

/** "Chưa chọn, coi như hoàn" (hoàn xong thì "Đã hoàn") / "Hoàn tiền" / "Giữ làm khoản trừ KT-000123 (1.000.000 ₫)". */
export function payableChoiceLabel(
  payable: Pick<CustomerPayable, "choice" | "creditCode" | "creditedAmount">,
  currency: string,
  refunded = false,
): string {
  if (payable.choice === "REFUND") return PAYABLE_LABELS.choice.REFUND;
  if (payable.choice === "CREDIT")
    return PAYABLE_LABELS.choice.CREDIT(
      payable.creditCode ?? null,
      payable.creditedAmount != null ? formatMoney(payable.creditedAmount, currency) : null,
    );
  return refunded ? PAYABLE_LABELS.figures.refunded : PAYABLE_LABELS.choice.none;
}

export function creditStatusLabel(status: CustomerCredit["status"]): string {
  return CUSTOMER_CREDIT_LABELS.statuses[status];
}

/** Nguồn của khoản trừ: nhãn chi tiết khi có, không thì loại nguồn (danh sách BE chỉ gửi loại). */
export function creditSourceLabel(credit: Pick<CustomerCredit, "sourceLabel" | "sourceKind">) {
  return payableSourceLabel(credit);
}

type OffsetCredit = Pick<
  CustomerCredit,
  "creditId" | "status" | "remaining" | "sourceOrderId" | "currency"
>;
type OffsetInstallment = Pick<
  Installment,
  "installmentId" | "orderId" | "status" | "outstanding" | "currency"
>;

/** BR-36: khoản trừ dùng được cho đợt — còn mở, còn tiền, cùng loại tiền, KHÔNG sinh từ chính đơn của đợt. */
export function offsetCreditsFor<T extends OffsetCredit>(
  credits: readonly T[],
  installment: Pick<OffsetInstallment, "orderId" | "currency">,
): T[] {
  return credits.filter(
    (credit) =>
      creditConvertible(credit) &&
      credit.sourceOrderId !== installment.orderId &&
      credit.currency === installment.currency,
  );
}

/**
 * Đợt / khoản phí nhận được tiền đối trừ: còn nhận tiền, còn phải thu, đơn khác đơn nguồn của khoản trừ. TT-22 (hợp đồng
 * API P8 §L3): khoản phí (phí huỷ, phí giao lại, phụ phí đổi địa chỉ) cũng trả được — bỏ lọc khoản phí. UI-only — Backend
 * phải re-check (409 OFFSET_RECEIPT_SELF / INSTALLMENT_NOT_PAYABLE).
 */
export function offsetInstallmentsFor<T extends OffsetInstallment>(
  installments: readonly T[],
  credit: Pick<OffsetCredit, "sourceOrderId" | "currency"> | null,
): T[] {
  return installments.filter(
    (i) =>
      installmentTakesMoney(i.status) &&
      i.outstanding > 0 &&
      (!credit || (i.orderId !== credit.sourceOrderId && i.currency === credit.currency)),
  );
}

/** Trần số tiền đối trừ (BR-36, không đổi ở TT-22): min(còn lại của khoản trừ, còn phải thu của đợt / khoản phí). */
export function offsetMax(
  credit: Pick<OffsetCredit, "remaining">,
  installment: Pick<OffsetInstallment, "outstanding">,
): number {
  return Math.max(0, Math.min(credit.remaining, installment.outstanding));
}

/**
 * Đợt / khoản phí của một lần dùng khoản trừ. TT-22: lần dùng có thể trỏ khoản phí (`installmentSeq` 21–40, không có mốc)
 * → hiện tên khoản phí, không "Đợt 21 — …".
 */
export function creditUseTitle(use: Pick<CreditUse, "installmentSeq" | "installmentName">): string {
  const seq = use.installmentSeq;
  if (seq >= FEE_INSTALLMENT_SEQ.first && seq <= FEE_INSTALLMENT_SEQ.last && use.installmentName)
    return use.installmentName;
  return installmentTitle({ seq, name: use.installmentName });
}

/** Nhãn thân thiện cho phiếu thu: mã sao kê; phiếu đối trừ (không mã) → "Phiếu đối trừ". */
export function receiptReferenceLabel(receipt: { reference?: string | null }): string {
  return receipt.reference || OFFSET_RECEIPT_LABELS.referenceFallback;
}
