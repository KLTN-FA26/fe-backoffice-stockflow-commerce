/**
 * bo-10 / bo-13 (rà UI WF-02 2026-11-27; tờ báo giá 30/12/2026): đầu tờ có khách và hạn mức / dư nợ khi BE gửi; kiểm giá
 * từng dòng (theo khung giá của BE, ADR-0021) cập nhật khi gõ, cùng nhắc ở cạnh tổng tiền và nút "Lưu và gửi".
 */
import { configure, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { QuoteEdit } from "..";
import { CUSTOMER, CUSTOMER_ID, QUOTE_ID } from "../__fixtures__/quote-ds02";
import { DEAL_DRAFT } from "../__fixtures__/quote-deal";
import { dealRequestRoute, priceCheckRoute } from "./price-check-answer";

vi.setConfig({ testTimeout: 20_000 });
configure({ asyncUtilTimeout: 3_000 });

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const detailUrl = `/quotes/${QUOTE_ID}`;
// Khung giá của SKU (một thùng): giá sàn 1.100.000 ₫, giá đề xuất 1.250.000 ₫.
const PRICE_CHECK = priceCheckRoute({ floor: 1_100_000, suggested: 1_250_000 });

function renderEdit(get: Record<string, () => unknown> = {}) {
  mockApi("SALES_STAFF", {
    get: {
      [detailUrl]: () => DEAL_DRAFT,
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      ...dealRequestRoute(),
      ...get,
    },
    post: PRICE_CHECK,
  });
  renderScreen(<QuoteEdit id={QUOTE_ID} />, "SALES_STAFF");
}

const customer = () => screen.findByRole("region", { name: "Khách hàng" });

describe("Quote form — customer and price check (bo-10, bo-13)", () => {
  it("shows the customer, and the price check updates as the carton price is typed", async () => {
    const user = userEvent.setup();
    renderEdit();
    expect(await within(await customer()).findByText(CUSTOMER.fullName)).toBeInTheDocument();
    // Named once: nothing else on the sheet says the customer again
    const price = await screen.findByRole("textbox", { name: "Giá / thùng dòng 1" });
    expect(screen.getAllByText(CUSTOMER.fullName)).toHaveLength(1);
    await user.clear(price);
    await user.type(price, "1250000");
    expect(await screen.findByText("Đạt giá đề xuất")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lưu và gửi khách" })).toBeVisible();
    // 1.000.000 ₫ / thùng dưới giá sàn 1.100.000 ₫: cần duyệt, ngay khi gõ.
    await user.clear(price);
    await user.type(price, "1000000");
    expect(await screen.findByText("1 dòng cần duyệt giá")).toBeInTheDocument();
    expect(screen.getByText("Dưới giá sàn")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lưu và gửi duyệt giá" })).toBeVisible();
  });

  it("the money of each batch is the last save's: it leaves while the typed price is another one", async () => {
    const user = userEvent.setup();
    const batchAmount = (batchNo: number) => ({
      batchNo,
      deliveryDate: null,
      cartons: 30,
      units: 30_000,
      goods: 36_000_000,
      surcharge: 0,
      plateFees: 0,
      tax: 2_880_000,
      total: 38_880_000,
      lines: [],
    });
    renderEdit({
      [detailUrl]: () => ({ ...DEAL_DRAFT, batchAmounts: [batchAmount(1), batchAmount(2)] }),
    });
    const batches = await screen.findByRole("table", {
      name: "Số thùng và giá trị dự kiến từng đợt",
    });
    const price = screen.getByRole<HTMLInputElement>("textbox", { name: "Giá / thùng dòng 1" });
    const saved = price.value;
    expect(batches).toHaveTextContent("38.880.000");
    await user.clear(price);
    await user.type(price, "1300000");
    expect(batches).not.toHaveTextContent("38.880.000");
    expect(screen.getByText("Số tiền từng đợt có sau khi lưu.")).toBeInTheDocument();
    await user.clear(price);
    if (saved) await user.type(price, saved);
    expect(batches).toHaveTextContent("38.880.000");
  });

  it("shows the customer's credit limit, balance and overdue amount when the BE gives them", async () => {
    renderEdit({
      [`/orders/credit-position/${CUSTOMER_ID}`]: () => ({
        customerId: CUSTOMER_ID,
        creditLimit: 500_000_000,
        exposure: 180_000_000,
        availableCredit: 320_000_000,
        currency: "VND",
        hasOverdue: true,
        overdueAmount: 7_048_620,
      }),
    });
    expect(await within(await customer()).findByText(/500\.000\.000/)).toBeInTheDocument();
    expect(within(await customer()).getByText(/320\.000\.000/)).toBeInTheDocument();
    expect(within(await customer()).getByText(/7\.048\.620 .* quá hạn/)).toBeInTheDocument();
  });

  it("a customer filed under the tax code: the number is said once, under the tax code's name", async () => {
    renderEdit({
      [detailUrl]: () => ({ ...DEAL_DRAFT, customerCode: "0317000001" }),
      [`/customers/${CUSTOMER_ID}`]: () => ({ ...CUSTOMER, taxCode: "0317000001" }),
    });
    expect(await within(await customer()).findByText("0317000001")).toBeInTheDocument();
    expect(within(await customer()).getByText("Mã số thuế")).toBeInTheDocument();
    expect(within(await customer()).queryByText("Mã khách hàng")).toBeNull();
  });

  it("a code of its own stands beside the tax code", async () => {
    renderEdit({
      [detailUrl]: () => ({ ...DEAL_DRAFT, customerCode: "KH-0007" }),
      [`/customers/${CUSTOMER_ID}`]: () => ({ ...CUSTOMER, taxCode: "0317000001" }),
    });
    expect(await within(await customer()).findByText("KH-0007")).toBeInTheDocument();
    expect(within(await customer()).getByText("0317000001")).toBeInTheDocument();
  });
});
