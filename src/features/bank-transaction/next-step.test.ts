import { describe, expect, it } from "vitest";

import { TOAST_MESSAGES } from "@/constants";
import { PAYMENT_RECEIPT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";

import { assignedTransactionAction } from "./next-step";

const canReceipts = (code: string) => code === PAYMENT_RECEIPT_PERMISSIONS.viewPage;

describe("assignedTransactionAction — giao dịch đã gán → 'Mở phiếu thu →'", () => {
  it("có phiếu thu + xem được phiếu thu → nút mở thẳng phiếu vừa lập", () => {
    expect(assignedTransactionAction({ receiptId: "rc-1" }, canReceipts)).toEqual({
      label: TOAST_MESSAGES.nextStep.openPaymentReceipt,
      href: PAYMENT_ROUTES.receipts.detail("rc-1"),
    });
  });
  it("chưa có phiếu thu, hoặc không có quyền → không nút", () => {
    expect(assignedTransactionAction({ receiptId: null }, canReceipts)).toBeUndefined();
    expect(assignedTransactionAction({ receiptId: "rc-1" }, () => false)).toBeUndefined();
  });
});
