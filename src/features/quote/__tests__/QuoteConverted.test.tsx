/**
 * The page of a quote that has become an order (owner 30/12/2026): the strip leads on - to the contract while the order
 * waits for one, and nowhere it no longer has to go - and what is done now and then stands in the header's menu.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";
import "@/test/jsdom-popover";

import { QuoteDetail } from "..";
import {
  CUSTOMER,
  CUSTOMER_ID,
  ORDER_ID,
  QUOTE_ACCEPTED,
  QUOTE_ID,
} from "../__fixtures__/quote-ds02";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const ORDER_NUMBER = "SO-20261120-900001";
/** What the customer accepted on the fixture. */
const ACCEPTED_TOTAL = 77_550_000;

function renderConverted(order: { status: string; total?: number }) {
  mockApi("SALES_STAFF", {
    get: {
      [`/quotes/${QUOTE_ID}`]: () => ({
        ...QUOTE_ACCEPTED,
        status: "CONVERTED",
        version: 3,
        projectId: "9b2f7c1e-3d4a-4b8f-9c0d-1e2f3a4b5c6d",
        convertedOrder: {
          orderId: ORDER_ID,
          orderNumber: ORDER_NUMBER,
          total: ACCEPTED_TOTAL,
          ...order,
        },
      }),
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
    },
  });
  renderScreen(<QuoteDetail id={QUOTE_ID} />, "SALES_STAFF");
}
const strip = async () => (await screen.findByText(ORDER_NUMBER)).parentElement!;
async function openMenu() {
  await userEvent.click(await screen.findByRole("button", { name: "Thao tác khác với báo giá" }));
  return screen.findByRole("button", { name: /Lập báo giá bổ sung/ });
}

describe("The quote's page once it is an order", () => {
  it("the order still waits for its contract: that is the next step, and the total is not said twice", async () => {
    renderConverted({ status: "DRAFT" });
    expect(await strip()).toHaveTextContent(
      `Đã tạo đơn ${ORDER_NUMBER}. Bước tiếp theo: lập và ký hợp đồng.`,
    );
    expect(screen.getByRole("link", { name: "Hợp đồng" })).toHaveAttribute(
      "href",
      `/admin/orders/${ORDER_ID}#contract`,
    );
    expect(screen.getAllByText(/77\.550\.000/)).toHaveLength(1);
  });

  it("a supplementary quote has moved the order's total: the strip says what it is now", async () => {
    renderConverted({ status: "PENDING_CONTRACT", total: 80_000_000 });
    expect(await strip()).toHaveTextContent(/Tổng đơn hiện là 80\.000\.000\s₫\. Bước tiếp theo/);
  });

  it.each([
    ["CONFIRMED", `Đã tạo đơn ${ORDER_NUMBER}.`],
    ["CANCELLED", `Đã tạo đơn ${ORDER_NUMBER}. Đơn đã huỷ.`],
  ])("order %s: no contract to draw up any more", async (status, text) => {
    renderConverted({ status });
    expect((await strip()).textContent).toBe(text);
  });

  it("the menu holds the supplementary quote and the new price; outside it there is no button for them", async () => {
    renderConverted({ status: "DRAFT" });
    await strip();
    expect(screen.queryByRole("button", { name: /Lập báo giá bổ sung/ })).toBeNull();
    expect(screen.queryByRole("link", { name: "Báo giá lại" })).toBeNull();
    expect(await openMenu()).toBeEnabled();
    expect(screen.getByRole("link", { name: "Báo giá lại" })).toBeInTheDocument();
  });

  it("past the contract the supplementary quote is off, its reason under its name", async () => {
    renderConverted({ status: "CONFIRMED" });
    const item = await openMenu();
    expect(item).toBeDisabled();
    expect(
      within(item).getByText("Đơn đã qua bước hợp đồng: không sửa bằng báo giá bổ sung được nữa."),
    ).toBeVisible();
  });
});
