import { describe, expect, it } from "vitest";

import { noticeTarget } from "./notice-target";

const ORDER = "/admin/orders/0a3f1e52-6c1d-4b7e-9a51-3f2f6f0c8d11";
type Notice = Parameters<typeof noticeTarget>[0];
const notice = (over: Partial<Notice>): Notice => ({
  link: ORDER,
  sourceType: null,
  category: "ORDER_FOLLOW_UP",
  dedupeKey: null,
  ...over,
});

describe("noticeTarget — a notice about an order opens the part of it that is to be dealt with", () => {
  it.each([
    [{ sourceType: "INSTALLMENT" }, "#payment"],
    [{ sourceType: "SALES_CONTRACT" }, "#contract"],
    [{ sourceType: "DELIVERY_FAILURE_CASE" }, "#delivery-failures"],
    [{ sourceType: "DELIVERY_SHORTFALL" }, "#shortfall-cards"],
    [{ sourceType: "SHIPMENT", category: "PAYMENT_DUE_AT_PACKING" }, "#payment"],
    [{ sourceType: "ORDER", dedupeKey: "order-unpaid:0a3f" }, "#payment"],
    [{ sourceType: "ORDER", dedupeKey: "payment-hold:0a3f:2026-12-01" }, "#payment"],
    [{ sourceType: "ORDER", dedupeKey: "payment-restored:0a3f:2026-12-01" }, "#payment"],
    [{ sourceType: "ORDER", dedupeKey: "contract-credit-review:0a3f" }, "#contract"],
    [{ sourceType: "ORDER", dedupeKey: "delivery-failure-open:0a3f" }, "#delivery-failures"],
    [{ sourceType: "ORDER", dedupeKey: "delivery-failure-overdue:0a3f" }, "#delivery-failures"],
    [{ sourceType: "ORDER", dedupeKey: "shortfall-overdue:0a3f" }, "#shortfall-cards"],
  ] as const)("%o → %s", (over, section) => {
    expect(noticeTarget(notice(over))).toBe(`${ORDER}${section}`);
  });

  it("what is not recognised keeps the BE's own link", () => {
    expect(noticeTarget(notice({ sourceType: "ORDER" }))).toBe(ORDER);
    expect(noticeTarget(notice({ sourceType: "SOMETHING_NEW", dedupeKey: "x" }))).toBe(ORDER);
  });

  it("a link that already says where, or that is not an order's page, is left alone", () => {
    for (const link of [
      `${ORDER}#cancellation-request`,
      `${ORDER}?tab=delivery`,
      "/admin/orders/credit-holds",
      "/admin/payment/installments/0a3f1e52-6c1d-4b7e-9a51-3f2f6f0c8d11",
    ])
      expect(noticeTarget(notice({ link, sourceType: "INSTALLMENT" }))).toBe(link);
    expect(noticeTarget(notice({ link: null, sourceType: "INSTALLMENT" }))).toBeNull();
  });
});
