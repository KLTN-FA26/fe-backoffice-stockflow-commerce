import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CUSTOMER_MONEY_PERMISSIONS } from "@/constants/payment";
import { bePage } from "@/test/api-screen";

import { CustomerCreditList, OrderPayablesSection, ReceivablesList } from "..";
import { RecordReceiptDialog } from "../components/RecordReceiptDialog";
import { installmentDtoSchema } from "../schemas";
import {
  ACCOUNTANT_GRANTS,
  SALES_GRANTS,
  installmentJson,
  mockPaymentApi,
  receiptJson,
  renderPaymentScreen,
} from "../__fixtures__/screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

/** Sale ghi lựa chọn của khách (`sales-order-holds:UPDATE`, hợp đồng API P8 §I). */
const SALE_WITH_CHOICE = [...SALES_GRANTS, CUSTOMER_MONEY_PERMISSIONS.recordChoice];

const payable = (over: Record<string, unknown> = {}) => ({
  payableId: "pay-1",
  orderId: "ord-1",
  orderNumber: "SO-1",
  sourceKind: "REDUCTION",
  sourceLabel: "REDUCTION",
  sourceId: "red-1",
  amount: 2_000_000,
  cancelled: false,
  createdAt: "2026-12-10T03:00:00Z",
  canChooseCredit: true,
  version: 3,
  ...over,
});
const owed = (payables: unknown[], credits: unknown[] = []) => ({
  orderId: "ord-1",
  orderNumber: "SO-1",
  currency: "VND",
  refundable: 2_000_000,
  refunded: 0,
  credited: 0,
  remaining: 2_000_000,
  payables,
  credits,
});
const credit = (over: Record<string, unknown> = {}) => ({
  creditId: "cr-1",
  code: "KT-000123",
  customerId: "cust-9",
  sourceOrderId: "ord-1",
  sourceOrderNumber: "SO-1",
  sourceKind: "REDUCTION",
  currency: "VND",
  amount: 2_000_000,
  usedAmount: 500_000,
  refundedAmount: 0,
  remaining: 1_500_000,
  status: "OPEN",
  createdAt: "2026-12-10T03:00:00Z",
  version: 4,
  ...over,
});

describe("OrderPayablesSection — phần hoàn của đơn (BR-39, TT-11)", () => {
  it("shows the four figures; Sale records the customer's choice with the payable's version", async () => {
    const api = mockPaymentApi(SALE_WITH_CHOICE, {
      get: { "/orders/ord-1/payables": () => owed([payable()]) },
      post: {
        "/orders/ord-1/payables/pay-1/choice": () =>
          owed([payable({ choice: "CREDIT", creditId: "cr-1", creditCode: "KT-000123" })]),
      },
    });
    renderPaymentScreen(<OrderPayablesSection orderId="ord-1" />);
    const section = await screen.findByRole("region", { name: "Số tiền phải trả khách" });
    for (const label of ["Phải hoàn", "Đã hoàn", "Đã chuyển thành khoản trừ", "Còn phải hoàn"])
      expect(within(section).getByText(label)).toBeInTheDocument();
    expect(within(section).getByText("Bớt phần giao thiếu")).toBeInTheDocument();
    expect(within(section).getByText(/Chưa chọn, coi như hoàn/)).toBeInTheDocument();

    await userEvent.click(within(section).getByRole("button", { name: /Ghi lựa chọn của khách/ }));
    await userEvent.click(await screen.findByRole("radio", { name: "Giữ làm khoản trừ" }));
    await userEvent.click(screen.getByRole("button", { name: "Ghi lựa chọn" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/orders/ord-1/payables/pay-1/choice", {
        choice: "CREDIT",
        version: 3,
      }),
    );
  });

  it("Kế toán reads the figures but records no choice", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: { "/orders/ord-1/payables": () => owed([payable()]) },
    });
    renderPaymentScreen(<OrderPayablesSection orderId="ord-1" />);
    await screen.findByText("Bớt phần giao thiếu");
    expect(screen.queryByRole("button", { name: /Ghi lựa chọn/ })).not.toBeInTheDocument();
  });

  it("a sum kept as a credit offers only 'khách đổi ý' while the credit is open", async () => {
    mockPaymentApi(SALE_WITH_CHOICE, {
      get: {
        "/orders/ord-1/payables": () =>
          owed(
            [
              payable({
                choice: "CREDIT",
                creditId: "cr-1",
                creditCode: "KT-000123",
                creditedAmount: 2_000_000,
              }),
            ],
            [credit()],
          ),
      },
    });
    renderPaymentScreen(<OrderPayablesSection orderId="ord-1" />);
    expect(await screen.findByText(/Giữ làm khoản trừ KT-000123/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Khách đổi ý/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Ghi lựa chọn/ })).not.toBeInTheDocument();
  });
});

describe("CustomerCreditList — khoản trừ trên hồ sơ khách (docs 15 §5.6)", () => {
  it("lists credits with what is left and the total; Sale can convert an open one", async () => {
    mockPaymentApi(SALE_WITH_CHOICE, {
      get: {
        "/customer-credits/summary": () => ({
          customerId: "cust-9",
          currency: "VND",
          openCount: 1,
          remaining: 1_500_000,
        }),
        "/customer-credits": () =>
          bePage([
            credit(),
            credit({ creditId: "cr-2", code: "KT-000124", status: "USED", remaining: 0 }),
          ]),
      },
    });
    renderPaymentScreen(<CustomerCreditList customerId="cust-9" />);
    expect(await screen.findByText(/1 khoản còn dùng được · còn 1\.500\.000/)).toBeInTheDocument();
    const open = (await screen.findByText("KT-000123")).closest("tr") as HTMLElement;
    expect(within(open).getByText("Còn dùng được")).toBeInTheDocument();
    await userEvent.click(within(open).getByRole("button", { name: "Thao tác với KT-000123" }));
    expect(await screen.findByRole("button", { name: /Khách đổi ý/ })).toBeInTheDocument();
  });
});

describe("RecordReceiptDialog — phiếu thu đối trừ (docs 15 §4.2 bước 6c, BR-36)", () => {
  it("Kế toán switches to OFFSET, picks a credit of another order; no statement reference is sent", async () => {
    const installment = installmentDtoSchema.parse(
      installmentJson({ milestone: "AFTER_DELIVERY", orderId: "ord-2", orderNumber: "SO-2" }),
    );
    const api = mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/installments": () =>
          bePage([installmentJson({ milestone: "AFTER_DELIVERY", orderId: "ord-2" })]),
        "/customer-credits": () => bePage([credit()]),
      },
      post: { "/payment-receipts": () => receiptJson({ kind: "OFFSET", reference: undefined }) },
    });
    renderPaymentScreen(
      <RecordReceiptDialog installment={installment} onClose={() => undefined} />,
    );
    await userEvent.click(await screen.findByRole("radio", { name: "Đối trừ khoản trừ" }));
    expect(screen.queryByLabelText(/Mã tham chiếu sao kê/)).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole("combobox", { name: "Khoản trừ dùng" }));
    await userEvent.type(screen.getByRole("combobox", { name: "Khoản trừ dùng" }), "KT");
    await userEvent.click(await screen.findByRole("option", { name: /KT-000123/ }));
    expect(screen.getByLabelText(/Số tiền đối trừ/)).toHaveValue("1500000");
    await userEvent.click(screen.getByRole("button", { name: "Lập phiếu đối trừ" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/payment-receipts", {
        customerId: "cust-9",
        kind: "OFFSET",
        customerCreditId: "cr-1",
        lines: [{ installmentId: "inst-2", amount: 1_500_000 }],
      }),
    );
  });

  it("TT-22: a fee item (phí giao lại) can be paid by offset — the switch shows and the fee stays picked", async () => {
    const fee = installmentDtoSchema.parse(
      installmentJson({
        milestone: "FAILED_TRIP_FEE",
        seq: 21,
        name: "Phí giao lại hàng",
        orderId: "ord-2",
        orderNumber: "SO-2",
      }),
    );
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/installments": () => bePage([]),
        "/customer-credits": () => bePage([credit()]),
      },
    });
    renderPaymentScreen(<RecordReceiptDialog installment={fee} onClose={() => undefined} />);
    await userEvent.click(await screen.findByRole("radio", { name: "Đối trừ khoản trừ" }));
    expect(await screen.findByRole("combobox", { name: "Đợt / khoản phí được trả" })).toHaveValue(
      "SO-2 · Phí giao lại hàng",
    );
  });

  it("Sales without payment-receipts:CREATE never see the receipt kind switch", () => {
    mockPaymentApi(SALES_GRANTS, { get: { "/installments": () => bePage([]) } });
    const installment = installmentDtoSchema.parse(installmentJson());
    renderPaymentScreen(
      <RecordReceiptDialog installment={installment} onClose={() => undefined} />,
    );
    expect(screen.queryByRole("radio", { name: "Đối trừ khoản trừ" })).not.toBeInTheDocument();
  });
});

describe("ReceivablesList — cột 'Khoản trừ còn lại' (TT-12, ẩn mặc định)", () => {
  it("shows the customer's credits left beside the debt, never subtracted from it", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/reports/receivables": () => ({
          asOf: "2026-12-14",
          rows: bePage([
            {
              customerId: "cust-9",
              customerName: "Công ty An Phát",
              currency: "VND",
              receivable: 50_000_000,
              overdue: 0,
              creditRemaining: 1_500_000,
            },
          ]),
          totals: [],
        }),
      },
    });
    renderPaymentScreen(<ReceivablesList />);
    const row = (await screen.findByRole("link", { name: /An Phát/ })).closest("tr") as HTMLElement;
    await userEvent.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
    await userEvent.click(await screen.findByRole("option", { name: "Khoản trừ còn lại" }));
    expect(screen.getByRole("columnheader", { name: /Khoản trừ còn lại/ })).toBeInTheDocument();
    expect(within(row).getByText(/^1\.500\.000/)).toBeInTheDocument();
    // Total and not due yet: nothing is late, and the credit is taken off neither
    expect(within(row).getAllByText(/^50\.000\.000/)).toHaveLength(2);
  });
});
