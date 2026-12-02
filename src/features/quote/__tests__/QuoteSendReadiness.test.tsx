/**
 * Sending a quote with the shipping fee (HOP-DONG-API shipping-fee-2026-12-01 §1.7, §3.3 Q5; decision 02/12/2026: no
 * budget estimate): the send says what is still missing before Sales click (address, warehouse, surcharges); action
 * gating over three permission sets (testing.md).
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, mockApi, renderScreen } from "@/test/api-screen";
import "@/test/jsdom-popover";

import { QuoteDetail } from "..";
import {
  CUSTOMER,
  CUSTOMER_ID,
  QUOTE_ACCEPTED,
  QUOTE_DRAFT_PLATE_UNPRICED,
  QUOTE_ID,
} from "../__fixtures__/quote-ds02";
import { FREIGHT_READY } from "../__fixtures__/quote-freight";

import type { TestRole } from "@/test/api-screen";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
});

const detailUrl = `/quotes/${QUOTE_ID}`;
const PRICED = {
  ...QUOTE_DRAFT_PLATE_UNPRICED,
  fees: QUOTE_ACCEPTED.fees,
  priced: true,
  proposed: QUOTE_ACCEPTED.proposed,
};
const READY = { ...PRICED, ...FREIGHT_READY };

function renderDetail(quote: object, role: TestRole = "SALES_STAFF", post = {}) {
  const api = mockApi(role, {
    get: {
      [detailUrl]: () => quote,
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
    },
    post,
  });
  renderScreen(<QuoteDetail id={QUOTE_ID} />, role);
  return api;
}

describe("Gửi khách khi còn thiếu phần phí vận chuyển (Q5)", () => {
  it.each([
    [{}, "Chọn địa chỉ giao trước khi gửi báo giá."],
    [{ deliveryAddress: undefined }, "Chọn địa chỉ giao trước khi gửi báo giá."],
    [{ originWarehouseId: undefined }, "Chọn kho dự kiến xuất trước khi gửi báo giá."],
    [
      { shippingFeeDerived: false },
      "Mỗi dòng cần phụ phí vận chuyển / thùng (được để 0) trước khi gửi.",
    ],
  ])("thiếu %j → nút Gửi khách khoá, lý do ngay dưới nút", async (missing, reason) => {
    renderDetail(Object.keys(missing).length === 0 ? PRICED : { ...READY, ...missing });
    expect(await screen.findByRole("button", { name: /Gửi khách/ })).toBeDisabled();
    expect(screen.getByText(reason)).toBeVisible();
  });

  it("đủ → gửi được; hộp xác nhận nêu địa chỉ khách sẽ thấy và các điều kiện đã có", async () => {
    renderDetail(READY);
    await userEvent.click(await screen.findByRole("button", { name: /Gửi khách/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/12 Nguyễn Huệ, Phường Bến Nghé/)).toBeVisible();
    const list = within(dialog).getByRole("region", { name: "Đủ điều kiện gửi khách" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    expect(list).not.toHaveTextContent("còn thiếu");
  });

  it("BE từ chối vì thiếu phụ phí → câu tiếng Việt và về form sửa", async () => {
    renderDetail(READY, "SALES_STAFF", {
      [`${detailUrl}/sending`]: () => {
        throw apiError(422, "QUOTE_SHIPPING_SURCHARGE_MISSING");
      },
    });
    await userEvent.click(await screen.findByRole("button", { name: /Gửi khách/ }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Gửi khách" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/admin/quotes/${QUOTE_ID}/edit`));
  });
});

describe("Action-gating nút gửi theo mã quyền (sales-quotes:UPDATE) — ba bộ quyền", () => {
  it.each([
    ["SALES_STAFF", true],
    ["SALES_MANAGER", false],
    ["ORDER_COORDINATOR", false],
  ] as const)("%s → nút Gửi khách: %s", async (role, shown) => {
    renderDetail(READY, role);
    await screen.findByRole("heading", { name: /QT-20261120-9001/ });
    await waitFor(() =>
      expect(screen.queryAllByRole("button", { name: /Gửi khách/ }).length > 0).toBe(shown),
    );
  });

  it("trạng thái cuối (CONVERTED) → không nút gửi", async () => {
    renderDetail({ ...QUOTE_ACCEPTED, ...FREIGHT_READY, status: "CONVERTED" });
    await screen.findByRole("heading", { name: /QT-20261120-9001/ });
    expect(screen.queryByRole("button", { name: /Gửi khách/ })).toBeNull();
  });
});
