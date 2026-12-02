/**
 * Chỗ ghép trợ lý vào chi tiết báo giá, chi tiết giao dịch ngân hàng và trang chi tiết thùng (kế hoạch v2 FE-4a, FE-4b). Đi qua
 * màn thật của feature + khe tuỳ chọn; cờ `ASSISTANT_UI` tắt → không khối nào, không lệnh `/assistant`.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API } from "@/constants/assistant";
import { api } from "@/lib/api/client";
import { bePage, mockApi, renderScreen } from "@/test/api-screen";
import "@/test/jsdom-popover";
import { CartonDetail } from "@/features/inventory/components/cartons/detail/CartonDetail";
import {
  CUSTOMER,
  CUSTOMER_ID,
  QUOTE_ACCEPTED,
  QUOTE_ID,
} from "@/features/quote/__fixtures__/quote-ds02";
import { AssistantUiProvider } from "@/providers/assistant-ui";

import { BankTransactionDetailWithSuggestions } from "./BankTransactionDetailWithSuggestions";
import { QuoteDetailWithAssistant } from "./QuoteDetailWithAssistant";

import type { AxiosRequestConfig } from "axios";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

type Spy = { mock: { calls: unknown[][] } };
const assistantCalls = (spy: Spy) =>
  spy.mock.calls.filter(([url]) => typeof url === "string" && url.startsWith("/assistant")).length;
const pause = () => new Promise((resolve) => setTimeout(resolve, 30));

describe("QuoteDetailWithAssistant — 'Soát giá (trợ lý)'", () => {
  const review = {
    quoteId: QUOTE_ID,
    quoteNumber: QUOTE_ACCEPTED.quoteNumber,
    quoteStatus: "DRAFT",
    customer: { id: CUSTOMER_ID, name: "Khách" },
    lines: [{ lineNo: 1, sku: "SKU-REVIEW-1", flags: ["NO_REFERENCE"] }],
    credit: null,
    flags: [],
  };
  function render(flag: boolean) {
    const api = mockApi("SALES_MANAGER", {
      get: {
        [`/quotes/${QUOTE_ID}`]: () => QUOTE_ACCEPTED,
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
        [ASSISTANT_API.priceReview(QUOTE_ID)]: () => review,
      },
    });
    renderScreen(
      <AssistantUiProvider value={flag}>
        <QuoteDetailWithAssistant id={QUOTE_ID} />
      </AssistantUiProvider>,
      "SALES_MANAGER",
    );
    return api;
  }

  it("cờ bật + quyền duyệt giá → khối gợi ý dưới phần kiểm giá cũ", async () => {
    render(true);
    const section = await screen.findByRole("region", { name: "Soát giá (trợ lý)" });
    expect(await within(section).findByText("SKU-REVIEW-1")).toBeInTheDocument();
    expect(within(section).getByText("Chưa có giá tham chiếu")).toBeInTheDocument();
  });

  it("cờ tắt → màn báo giá như cũ, không lệnh /assistant", async () => {
    const { get } = render(false);
    await screen.findByRole("table", { name: "Các dòng của báo giá" });
    await pause();
    expect(screen.queryByRole("region", { name: "Soát giá (trợ lý)" })).not.toBeInTheDocument();
    expect(assistantCalls(get)).toBe(0);
  });
});

describe("BankTransactionDetailWithSuggestions — gợi ý khớp", () => {
  const ID = "55555555-0000-4000-8000-0000000000d1";
  const CUSTOMER = "66666666-0000-4000-8000-0000000000d2";
  const INSTALLMENT = "77777777-0000-4000-8000-0000000000d3";
  const transaction = {
    id: ID,
    provider: "SEPAY",
    source: "WEBHOOK",
    amount: 600_000,
    currency: "VND",
    content: "HD-20261126-0001-1 DOT2",
    transactionAt: "2026-11-26T03:00:00Z",
    receivedAt: "2026-11-26T03:00:05Z",
    status: "NEEDS_REVIEW",
    reviewReason: "NO_MATCH",
    automatic: false,
  };
  const suggestion = {
    installmentId: INSTALLMENT,
    customerId: CUSTOMER,
    contractNumber: "HD-20261126-0001-1",
    orderNumber: "SO-0001",
    customerName: "Công ty Ly Giấy Xanh",
    label: "Đợt 2",
    transferReference: "HD-20261126-0001-1 DOT2",
    amountDue: 600_000,
    score: 90,
    reasons: ["CONTRACT_NUMBER_IN_CONTENT"],
    href: `/admin/payment/installments/${INSTALLMENT}`,
  };
  function render(
    flag: boolean,
    pick: Record<string, unknown> = suggestion,
    tx: Record<string, unknown> = transaction,
  ) {
    const api = mockApi("ACCOUNTANT", {
      get: {
        [`/bank-transactions/${ID}`]: () => tx,
        "/installments": () => bePage([]),
        [`/customers/${CUSTOMER}`]: () => ({ customerId: CUSTOMER, name: "Công ty Ly Giấy Xanh" }),
        [ASSISTANT_API.matchSuggestions(ID)]: () => ({
          transaction: {
            id: ID,
            status: "NEEDS_REVIEW",
            amount: 600_000,
            transactionAt: transaction.transactionAt,
          },
          suggestions: [pick],
          ambiguous: false,
        }),
      },
    });
    renderScreen(
      <AssistantUiProvider value={flag}>
        <BankTransactionDetailWithSuggestions id={ID} />
      </AssistantUiProvider>,
      "ACCOUNTANT",
    );
    return api;
  }

  it("khối nằm dưới 'Đợt có thể khớp'; Chọn → mở hộp gán có sẵn, chọn sẵn khách", async () => {
    const { get } = render(true);
    const panel = await screen.findByRole("region", { name: "Gợi ý khớp (trợ lý)" });
    const matches = screen.getByRole("region", { name: "Đợt có thể khớp" });
    expect(matches.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await userEvent.click(await within(panel).findByRole("button", { name: /^Chọn / }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await waitFor(() =>
      expect(get.mock.calls.some(([url]) => url === `/customers/${CUSTOMER}`)).toBe(true),
    );
  });

  it("gợi ý thiếu customerId → hộp gán mở, không chọn sẵn khách", async () => {
    const { get } = render(true, { ...suggestion, customerId: undefined });
    const panel = await screen.findByRole("region", { name: "Gợi ý khớp (trợ lý)" });
    await userEvent.click(await within(panel).findByRole("button", { name: /^Chọn / }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await pause();
    expect(get.mock.calls.some(([url]) => url === `/customers/${CUSTOMER}`)).toBe(false);
  });

  it("gợi ý thiếu customerId nhưng giao dịch nhận ra khách → hộp gán chọn sẵn khách của giao dịch", async () => {
    const { get } = render(
      true,
      { ...suggestion, customerId: undefined },
      { ...transaction, customerId: CUSTOMER },
    );
    const panel = await screen.findByRole("region", { name: "Gợi ý khớp (trợ lý)" });
    const button = await within(panel).findByRole("button", { name: /^Chọn / });
    // Đợt của MỘT khách trong hộp gán (`?customerId=`, không có `outstanding` như khối "Đợt có thể khớp")
    const installmentsOf = () =>
      get.mock.calls.filter(([url, config]) => {
        const params = (config as { params?: URLSearchParams } | undefined)?.params;
        return (
          url === "/installments" &&
          params?.get("customerId") === CUSTOMER &&
          !params.has("outstanding")
        );
      }).length;
    const before = installmentsOf();
    await userEvent.click(button);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    // Hộp gán đọc đợt của khách đã chọn sẵn
    await waitFor(() => expect(installmentsOf()).toBeGreaterThan(before));
  });

  it("cờ tắt → không khối, không lệnh /assistant", async () => {
    const { get } = render(false);
    await screen.findByRole("region", { name: "Đợt có thể khớp" });
    await pause();
    expect(screen.queryByRole("region", { name: "Gợi ý khớp (trợ lý)" })).not.toBeInTheDocument();
    expect(assistantCalls(get)).toBe(0);
  });
});

describe("CartonDetail — extraSlot", () => {
  const LPN = "LPN-20261111-000046";
  const carton = {
    lpn: LPN,
    sku: "BAG-CUP-2",
    unitOfMeasure: "CARTON",
    nominalQty: 500,
    onHand: 480,
    reserved: 20,
    status: "IN_STOCK",
    locationCode: "HCM-QC01",
    warehouseId: "0e380000-0000-4000-8000-000000000001",
    warehouseCode: "HCM",
    productName: "Túi đựng ly",
    stockStatuses: [],
    receivedAt: "2026-11-11T13:19:35.225Z",
    source: "IN_WAREHOUSE",
    heldFor: [],
  };
  function render(slot?: (lpn: string) => React.ReactNode) {
    mockApi(
      "WAREHOUSE_MANAGER",
      {},
      { extra: ["inventory-stock-packages:VIEW_PAGE", "inventory-stock-packages:READ"] },
    );
    // Màn thùng đọc qua `api.request` (`features/inventory/transport.ts`)
    vi.spyOn(api, "request").mockImplementation(async (config: AxiosRequestConfig) => {
      if (config.url === `/inventory/stock-packages/${LPN}`)
        return { status: 200, data: { ...carton, closedAt: null, contents: [] } };
      return { status: 200, data: bePage([]) };
    });
    renderScreen(<CartonDetail lpn={LPN} extraSlot={slot} />, "WAREHOUSE_MANAGER");
  }

  it("khe nhận LPN và đứng ngay dưới header, trước hồ sơ thùng", async () => {
    render((lpn) => <p>Khe của {lpn}</p>);
    const slot = await screen.findByText(`Khe của ${LPN}`);
    expect(slot.previousElementSibling?.tagName).toBe("HEADER");
    expect(slot.nextElementSibling).toBe(screen.getByRole("region", { name: "Hồ sơ thùng" }));
  });

  it("không truyền khe → trang như cũ", async () => {
    render();
    await screen.findByRole("region", { name: "Hồ sơ thùng" });
    expect(screen.queryByText(/Khe của/)).not.toBeInTheDocument();
  });
});
