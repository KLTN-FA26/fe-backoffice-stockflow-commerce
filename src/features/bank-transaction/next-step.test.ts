import { describe, expect, it } from "vitest";

import { TOAST_MESSAGES } from "@/constants";
import { PAYMENT_RECEIPT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";

import { assignedTransactionAction } from "./next-step";

const canReceipts = (code: string) => code === PAYMENT_RECEIPT_PERMISSIONS.viewPage;

describe("assignedTransactionAction — giao dịch đã gán → 'Phiếu thu →'", () => {
  it("có phiếu thu + xem được phiếu thu → nút tới danh sách phiếu thu, nổi phiếu vừa lập", () => {
    expect(assignedTransactionAction({ receiptId: "rc-1" }, canReceipts)).toEqual({
      label: TOAST_MESSAGES.nextStep.openPaymentReceipts,
      href: `${PAYMENT_ROUTES.receipts.list}?highlight=rc-1`,
    });
  });
  it("chưa có phiếu thu, hoặc không có quyền → không nút", () => {
    expect(assignedTransactionAction({ receiptId: null }, canReceipts)).toBeUndefined();
    expect(assignedTransactionAction({ receiptId: "rc-1" }, () => false)).toBeUndefined();
  });
});
