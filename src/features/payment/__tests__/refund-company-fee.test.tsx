/**
 * D46/D50, HOP-DONG-API-2 E-BO9: lần tính có phí do công ty chịu — Kế toán đọc "Phí do công ty chịu" với số tiền (khách bị
 * tính 0), không đọc "Phí giữ lại: 0 ₫ (30%)" như một khoản phí của khách. Phí khách chịu hiện như cũ. Phần công ty chịu
 * bằng 0 (giữ % mà chưa thu gì, FB-4) thì không có dòng.
 */
import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RefundDetail } from "..";
import {
  ACCOUNTANT_GRANTS,
  mockPaymentApi,
  refundJson,
  renderPaymentScreen,
} from "../__fixtures__/screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

/** BE `OrderRefundResponse.Settlement` của lần huỷ giữ 30 % trên 10.000.000 đã thu. */
const cancelled = {
  settlementId: "stl-cancel",
  kind: "ORDER_CANCELLED",
  collected: 10_000_000,
  closed: 0,
  reduced: 0,
  surplus: 0,
  fee: 0,
  feePercent: 30,
  feeReason: "Đã in",
  feeCovered: 0,
  refundable: 10_000_000,
  feeOwed: 0,
  feeItemId: null,
  settledAt: "2026-11-20T04:00:00Z",
  shipmentId: null,
  shippingFeeWaived: 0,
  carriedToFee: 0,
};

function renderWith(settlement: Record<string, unknown>) {
  mockPaymentApi(ACCOUNTANT_GRANTS, {
    get: {
      "/refunds/orders/ord-50": () =>
        refundJson({ refundable: 10_000_000, remaining: 10_000_000, settlements: [settlement] }),
    },
  });
  renderPaymentScreen(<RefundDetail orderId="ord-50" />);
}

/** Ô giá trị của một dòng `InfoRow` theo nhãn. */
function valueOf(label: string) {
  const term = screen.getByText(label, { selector: "dt" });
  const value = term.nextElementSibling;
  if (!(value instanceof HTMLElement)) throw new Error(`Không có giá trị cho ${label}`);
  return value;
}

describe("E-BO9: a fee the company bears on the refund detail", () => {
  it("COMPANY: 'Phí do công ty chịu' with the amount and percent; the customer's fee reads 0 with no percent", async () => {
    renderWith({ ...cancelled, feeBearer: "COMPANY", feeBorneByCompany: 3_000_000 });
    expect(await screen.findByText("Phí do công ty chịu", { selector: "dt" })).toBeInTheDocument();
    const borne = valueOf("Phí do công ty chịu");
    expect(within(borne).getByText(/3\.000\.000/)).toBeInTheDocument();
    expect(borne).toHaveTextContent("(30%)");
    expect(borne).toHaveTextContent(/Khách không bị tính phí/);
    expect(valueOf("Phí giữ lại")).not.toHaveTextContent("30%");
  });

  it("CUSTOMER: unchanged — the fee with its percent, no company row", async () => {
    renderWith({ ...cancelled, fee: 3_000_000, feeBearer: "CUSTOMER", feeBorneByCompany: 0 });
    expect(await screen.findByText("Phí giữ lại", { selector: "dt" })).toBeInTheDocument();
    const fee = valueOf("Phí giữ lại");
    expect(fee).toHaveTextContent(/3\.000\.000/);
    expect(fee).toHaveTextContent("(30%)");
    expect(screen.queryByText("Phí do công ty chịu")).not.toBeInTheDocument();
  });

  it("FB-4: COMPANY with nothing borne (a share of nothing collected) shows no company row", async () => {
    renderWith({
      ...cancelled,
      collected: 0,
      refundable: 0,
      feeBearer: "COMPANY",
      feeBorneByCompany: 0,
    });
    expect(await screen.findByText("Phí giữ lại", { selector: "dt" })).toBeInTheDocument();
    expect(screen.queryByText("Phí do công ty chịu")).not.toBeInTheDocument();
  });

  it("an older BE without the fields reads as before", async () => {
    renderWith({ ...cancelled, fee: 3_000_000 });
    expect(await screen.findByText("Phí giữ lại", { selector: "dt" })).toBeInTheDocument();
    expect(valueOf("Phí giữ lại")).toHaveTextContent("(30%)");
    expect(screen.queryByText("Phí do công ty chịu")).not.toBeInTheDocument();
  });
});
