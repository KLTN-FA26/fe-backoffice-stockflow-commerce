/**
 * Phần 8 — vòng đời khoản trừ (docs 15 §5.6) và thao tác được phép trên số phải trả khách / khoản trừ (TT-11, §4.5 bước
 * 16b). UI-only — Backend phải re-check (`sales-order-holds:UPDATE`, 409 CUSTOMER_PAYABLE_CHOICE_NOT_ALLOWED /
 * CUSTOMER_CREDIT_NOT_OPEN).
 */

import { CUSTOMER_MONEY_PERMISSIONS, PAYMENT_RECEIPT_PERMISSIONS } from "@/constants/payment";

import type { CustomerCreditStatus, PAYMENT_UNKNOWN, PayableChoice } from "@/constants/payment";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { CreditSummary, CustomerCredit, CustomerPayable } from "./types";

type Can = (code: PermissionCode) => boolean;
type CreditReadStatus = CustomerCreditStatus | typeof PAYMENT_UNKNOWN;

/**
 * docs 15 §5.6: `Open` → `Used` (dùng hết) / `Refunded` (khách đổi ý); huỷ phiếu đối trừ khôi phục → `Open` từ cả hai
 * (hợp đồng API P8 §E). Không có trạng thái cuối tuyệt đối — nhưng chỉ `Open` mới có thao tác.
 */
export const CUSTOMER_CREDIT_TRANSITIONS: Readonly<
  Record<CreditReadStatus, readonly CustomerCreditStatus[]>
> = {
  OPEN: ["USED", "REFUNDED"],
  USED: ["OPEN"],
  REFUNDED: ["OPEN"],
  UNKNOWN: [],
};

export type PayableAction = "recordChoice" | "changeMind";

/**
 * Thao tác trên một số phải trả khách (TT-11, TT-19):
 * - "Ghi lựa chọn của khách": chưa huỷ, chưa thành khoản trừ, và còn gì để ghi — chưa chọn (ghi hoàn / khoản trừ), hoặc
 *   đang "hoàn" mà BE cho chọn khoản trừ (`canChooseCredit`: đơn còn phải hoàn).
 * - "Khách đổi ý": đã thành khoản trừ và khoản trừ đó còn mở (`CREDIT` là cuối — đổi lại bằng chuyển khoản trừ thành hoàn).
 */
export function allowedPayableActions(
  payable: Pick<CustomerPayable, "cancelled" | "choice" | "canChooseCredit" | "creditId">,
  credits: readonly Pick<CreditSummary, "creditId" | "status" | "remaining">[],
  can: Can,
): PayableAction[] {
  if (payable.cancelled || !can(CUSTOMER_MONEY_PERMISSIONS.recordChoice)) return [];
  if (payable.choice === "CREDIT") {
    const credit = credits.find((c) => c.creditId === payable.creditId);
    return credit && creditConvertible(credit) ? ["changeMind"] : [];
  }
  return payable.choice === null || payable.canChooseCredit ? ["recordChoice"] : [];
}

/**
 * Trong hộp thoại ghi lựa chọn: "hoàn" chọn được khi chưa đang là hoàn; "khoản trừ" khi BE cho (`canChooseCredit` — đơn
 * còn phải hoàn, TT-19).
 */
export function payableChoiceDisabled(
  payable: Pick<CustomerPayable, "choice" | "canChooseCredit">,
  choice: PayableChoice,
): boolean {
  return choice === "REFUND" ? payable.choice === "REFUND" : !payable.canChooseCredit;
}

/** Khoản trừ còn mở và còn tiền — đổi ý / đối trừ được. */
export const creditConvertible = (credit: Pick<CustomerCredit, "status" | "remaining">) =>
  CUSTOMER_CREDIT_TRANSITIONS[credit.status].includes("REFUNDED") && credit.remaining > 0;

export type CreditAction = "convertToRefund";

/** Khách đổi ý trên khoản trừ (Sale, `sales-order-holds:UPDATE`). */
export function allowedCreditActions(
  credit: Pick<CustomerCredit, "status" | "remaining">,
  can: Can,
): CreditAction[] {
  return creditConvertible(credit) && can(CUSTOMER_MONEY_PERMISSIONS.recordChoice)
    ? ["convertToRefund"]
    : [];
}

/** Lập phiếu đối trừ: như lập phiếu thu (Kế toán, `payment-receipts:CREATE`) + đọc khoản trừ (`payment-refunds:READ`). */
export const canRecordOffset = (can: Can) =>
  can(PAYMENT_RECEIPT_PERMISSIONS.create) && can(CUSTOMER_MONEY_PERMISSIONS.read);
