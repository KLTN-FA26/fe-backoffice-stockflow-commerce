/**
 * Màn Hoàn tiền — lần tính có phí do công ty chịu (HOP-DONG-API-2 §C7, E-BO9; D50): dòng "Phí do công ty chịu" khi
 * `feeBearer = COMPANY` / `companyBorneFee > 0`; phí khách chịu và BE cũ không có dòng này.
 */
import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RefundSettlements } from "../components/RefundSettlements";
import { orderRefundDtoSchema } from "../schemas";
import { ACCOUNTANT_GRANTS, mockPaymentApi, renderPaymentScreen } from "../__fixtures__/screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const refundWith = (settlement: Record<string, unknown>) =>
  orderRefundDtoSchema.parse({
    orderId: "ord-13",
    orderNumber: "SO-20261108-000013",
    currency: "VND",
    refundStatus: "PENDING",
    refundable: 1_000_000,
    refunded: 0,
    remaining: 1_000_000,
    settlements: [
      {
        settlementId: "s-1",
        kind: "ORDER_CANCELLED",
        collected: 1_000_000,
        closed: 0,
        reduced: 0,
        surplus: 1_000_000,
        fee: 0,
        feeCovered: 0,
        refundable: 1_000_000,
        feeOwed: 0,
        settledAt: "2026-11-20T03:00:00Z",
        ...settlement,
      },
    ],
  });

describe("RefundSettlements — phí do công ty chịu", () => {
  it("COMPANY → dòng 'Phí do công ty chịu' với số BE trả", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS);
    renderPaymentScreen(
      <RefundSettlements
        refund={refundWith({
          feeBearer: "COMPANY",
          companyBorneFee: 400_000,
          feeReason: "Phôi đã in",
        })}
      />,
    );
    const label = await screen.findByText("Phí do công ty chịu");
    expect(label.parentElement).toHaveTextContent(/400\.000/);
  });

  it("phí khách chịu, hoặc BE cũ không có hai trường → không có dòng công ty chịu", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS);
    renderPaymentScreen(
      <>
        <RefundSettlements refund={refundWith({ feeBearer: "CUSTOMER", fee: 300_000 })} />
        <RefundSettlements refund={refundWith({})} />
      </>,
    );
    expect((await screen.findAllByText("Phí giữ lại")).length).toBe(2);
    expect(screen.queryByText("Phí do công ty chịu")).not.toBeInTheDocument();
  });
});
