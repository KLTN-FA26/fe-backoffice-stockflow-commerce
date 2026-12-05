import { describe, expect, it } from "vitest";

import { TOAST_MESSAGES } from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";

import { issuedEInvoiceAction } from "./next-step";

const canInstallments = (code: string) => code === PAYMENT_INSTALLMENT_PERMISSIONS.viewPage;

describe("issuedEInvoiceAction — hoá đơn đã phát hành → 'Lịch thu của khách →'", () => {
  it("ISSUED + xem được đợt thanh toán → nút tới các đợt của đơn", () => {
    expect(issuedEInvoiceAction({ status: "ISSUED", orderId: "o-1" }, canInstallments)).toEqual({
      label: TOAST_MESSAGES.nextStep.openInstallments,
      href: PAYMENT_ROUTES.installments.ofOrder("o-1"),
    });
  });
  it("còn chờ nhà cung cấp (SUBMITTING), nháp, bị từ chối → không nút", () => {
    for (const status of ["SUBMITTING", "DRAFT", "REJECTED"] as const) {
      expect(issuedEInvoiceAction({ status, orderId: "o-1" }, canInstallments)).toBeUndefined();
    }
  });
  it("không có quyền xem đợt thanh toán → không nút", () => {
    expect(issuedEInvoiceAction({ status: "ISSUED", orderId: "o-1" }, () => false)).toBeUndefined();
  });
});
