/**
 * "Phí do công ty chịu" (HOP-DONG-API-2 §C7, E-BO9; D50): nhãn trên thẻ Thanh toán của đơn và trong kết quả tất toán khi
 * `feeBearer = COMPANY` / `companyBorneFee > 0`; bộ lọc danh sách đơn `companyBorneFee=true`.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiOrderAt } from "../../__fixtures__/order";
import { DETAIL_PATH } from "../../__fixtures__/detail";
import { clickOrderDetailTab } from "../../__fixtures__/render";
import {
  REFUND_PATH,
  REQUESTS_PATH,
  WF4_PERMISSION_SETS,
  apiCancellationRequest,
  apiRefund,
  renderWf4Detail,
  requestPage,
} from "../../__fixtures__/wf4";
import { buildOrderListQuery } from "../../api";
import { cancellationSettlementOf, isCompanyBorne } from "./CancellationSettlementPanel";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const cancelledByCompany = (patch: Record<string, unknown> = {}) =>
  apiOrderAt("CANCELLED", {
    cancellation: {
      reasonCode: "CUSTOMER_REQUEST",
      reason: "CUSTOMER_REQUEST",
      feeReason: "Phôi đã in",
      feeDetail: "Công ty chịu tiền phôi",
      feeAmount: 400_000,
      feeBearer: "COMPANY",
    },
    companyBorneFee: 400_000,
    ...patch,
  });

async function financeCard(order: () => unknown) {
  await renderWf4Detail(WF4_PERMISSION_SETS.sales, { [DETAIL_PATH]: order }, "CANCELLED");
  await screen.findAllByRole("tab", { name: "Thanh toán" });
  clickOrderDetailTab("Thanh toán");
  return (await screen.findByRole("heading", { name: "Thanh toán" })).parentElement as HTMLElement;
}

describe("Thẻ Thanh toán của đơn — phí công ty chịu", () => {
  it("phí huỷ do công ty chịu → dòng 'Phí do công ty chịu' thay cho 'Phí thoả thuận'", async () => {
    const card = await financeCard(() => cancelledByCompany());
    const label = within(card).getByText("Phí do công ty chịu");
    expect(label.nextElementSibling).toHaveTextContent(/400\.000/);
    expect(within(card).queryByText("Phí thoả thuận")).not.toBeInTheDocument();
  });

  it("phí khách chịu (hoặc đơn cũ không có bên chịu phí) → vẫn là 'Phí thoả thuận', không nhãn công ty", async () => {
    const card = await financeCard(() =>
      cancelledByCompany({
        cancellation: { reasonCode: "CUSTOMER_REQUEST", feeAmount: 400_000, feeBearer: "CUSTOMER" },
        companyBorneFee: 0,
      }),
    );
    expect(within(card).getByText("Phí thoả thuận")).toBeInTheDocument();
    expect(within(card).queryByText("Phí do công ty chịu")).not.toBeInTheDocument();
  });

  it("phí đóng phần còn lại do công ty chịu (companyBorneFee > 0, không huỷ) → dòng 'Phí do công ty chịu'", async () => {
    const card = await financeCard(() =>
      apiOrderAt("CANCELLED", { cancellation: null, companyBorneFee: 250_000 }),
    );
    expect(within(card).getByText("Phí do công ty chịu").nextElementSibling).toHaveTextContent(
      /250\.000/,
    );
  });
});

describe("Kết quả tất toán — phí công ty chịu", () => {
  it("feeBearer COMPANY / companyBorneFee > 0 → 'Phí do công ty chịu'; khách chịu thì không", () => {
    expect(
      isCompanyBorne({
        settlementId: "s",
        kind: "ORDER_CANCELLED",
        collected: 0,
        feeBearer: "COMPANY",
      }),
    ).toBe(true);
    expect(
      isCompanyBorne({
        settlementId: "s",
        kind: "ORDER_CANCELLED",
        collected: 0,
        companyBorneFee: 1,
      }),
    ).toBe(true);
    expect(
      isCompanyBorne({
        settlementId: "s",
        kind: "ORDER_CANCELLED",
        collected: 0,
        feeBearer: "CUSTOMER",
      }),
    ).toBe(false);
    expect(
      cancellationSettlementOf({ orderId: "o", currency: "VND", refundStatus: "NONE" }),
    ).toBeUndefined();
  });

  it("thẻ yêu cầu huỷ đã duyệt: kết quả tất toán hiện dòng 'Phí do công ty chịu' với số BE trả", async () => {
    await renderWf4Detail(WF4_PERMISSION_SETS.sales, {
      [REQUESTS_PATH]: () => requestPage([apiCancellationRequest({ status: "APPROVED" })]),
      [REFUND_PATH]: () =>
        apiRefund({
          settlements: [
            {
              settlementId: "s-1",
              kind: "ORDER_CANCELLED",
              collected: 1_000_000,
              fee: 0,
              feeCovered: 0,
              refundable: 1_000_000,
              feeOwed: 0,
              feeReason: "Phôi đã in",
              feeBearer: "COMPANY",
              companyBorneFee: 400_000,
            },
          ],
        }),
    });
    await screen.findAllByRole("tab", { name: "Trả hàng & huỷ" });
    clickOrderDetailTab("Trả hàng & huỷ");
    const panel = (await screen.findByRole("heading", { name: "Kết quả tất toán tiền" }))
      .parentElement as HTMLElement;
    await waitFor(() => expect(within(panel).getByText("Phí do công ty chịu")).toBeInTheDocument());
    expect(within(panel).getByText("Phí do công ty chịu").parentElement).toHaveTextContent(
      /400\.000/,
    );
  });
});

describe("Danh sách đơn — lọc 'Phí do công ty chịu' (companyBorneFee=true)", () => {
  it("bật → gửi BE companyBorneFee=true; tắt → không gửi", () => {
    expect(buildOrderListQuery({ companyBorneFee: true }).get("companyBorneFee")).toBe("true");
    expect(buildOrderListQuery({ companyBorneFee: false }).has("companyBorneFee")).toBe(false);
    expect(buildOrderListQuery({}).has("companyBorneFee")).toBe(false);
  });
});
