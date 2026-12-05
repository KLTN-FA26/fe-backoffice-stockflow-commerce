/**
 * bo-10 / bo-13 (rà UI WF-02 2026-11-27): khung tóm tắt bên phải form báo giá — khách, kiểm tra giá từng dòng cập nhật khi
 * gõ, giá tham chiếu dưới ô đơn giá, nút "Lưu và gửi"; lỗi tải SKU riêng có nút Thử lại.
 */
import { configure, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QUOTE_FREIGHT_ERROR_MESSAGES } from "@/constants/labels-quote-shipping";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { QuoteCreate } from "..";
import {
  CUSTOMER,
  CUSTOMER_ID,
  QUOTE_ACCEPTED,
  QUOTE_DRAFT_PLATE_UNPRICED,
  SKU,
} from "../__fixtures__/quote-ds02";
import { pickProject, projectRoutes } from "./project-picker";

// The quote form now also loads the address book and warehouses (VC-7, VC-9); on a busy parallel run the default
// 5 s per test and 1 s per `findBy` are too short for the whole form to render.
vi.setConfig({ testTimeout: 20_000 });
configure({ asyncUtilTimeout: 3_000 });

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace }),
  useSearchParams: () => new URLSearchParams(`customerId=${CUSTOMER_ID}`),
}));

afterEach(() => {
  vi.restoreAllMocks();
  replace.mockReset();
});

const SKU_ROW = {
  id: "v1",
  productId: "p1",
  sku: SKU,
  name: "Ly 12oz xanh",
  ownerCustomerId: CUSTOMER_ID,
  status: "ACTIVE",
  unitsPerCarton: 1000,
};
// Bậc giá riêng của khách: 20 thùng → 1.250 ₫, 50 → 1.150 ₫, 100 → 1.050 ₫.
const PRICE = {
  customerId: CUSTOMER_ID,
  sku: SKU,
  measure: "CARTON",
  moq: 20,
  tiers: QUOTE_ACCEPTED.lines[0]?.tiers ?? [],
  version: 1,
};

function renderCreate(skus: () => unknown = () => [SKU_ROW]) {
  const api = mockApi("SALES_STAFF", {
    get: {
      ...projectRoutes(),
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      "/customer-skus": skus,
      [`/catalog/customer-prices/${CUSTOMER_ID}/${SKU}`]: () => PRICE,
    },
    post: { "/quotes": () => QUOTE_DRAFT_PLATE_UNPRICED },
  });
  renderScreen(<QuoteCreate />, "SALES_STAFF");
  return api;
}

const summary = () => screen.getByRole("complementary", { name: "Tóm tắt báo giá" });

describe("Quote form — summary panel (bo-10, bo-13)", () => {
  it("shows the customer, and the price check updates as the carton price is typed (F6: at the line's cartons)", async () => {
    const user = userEvent.setup();
    renderCreate();
    await screen.findByText("Ly 12oz xanh");
    expect(await within(summary()).findByText(CUSTOMER.fullName)).toBeInTheDocument();

    await user.type(screen.getByRole("textbox", { name: "Số thùng dòng 1" }), "20");
    await user.click(await screen.findByRole("button", { name: /Gợi ý 1\.250\.000/ }));
    // Bằng giá riêng của khách ở 20 thùng: dòng đạt.
    expect(within(summary()).getByText("1/1 dòng đạt giá")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lưu và gửi khách" })).toBeVisible();

    // 1.000.000 ₫ / thùng thấp hơn 1.250.000 ₫ 20% (> ngưỡng 10%): cần duyệt, ngay khi gõ.
    const price = screen.getByRole("textbox", { name: "Giá / thùng dòng 1" });
    await user.clear(price);
    await user.type(price, "1000000");
    expect(within(summary()).getByText("1 dòng cần duyệt giá")).toBeInTheDocument();
    expect(within(summary()).getByText("Cần duyệt")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lưu và gửi duyệt giá" })).toBeVisible();
  });

  it("shows the customer's credit limit, balance and overdue amount when the BE gives them", async () => {
    mockApi("SALES_STAFF", {
      get: {
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
        "/customer-skus": () => [SKU_ROW],
        [`/catalog/customer-prices/${CUSTOMER_ID}/${SKU}`]: () => PRICE,
        [`/orders/credit-position/${CUSTOMER_ID}`]: () => ({
          customerId: CUSTOMER_ID,
          creditLimit: 500_000_000,
          exposure: 180_000_000,
          availableCredit: 320_000_000,
          currency: "VND",
          hasOverdue: true,
          overdueAmount: 7_048_620,
        }),
      },
    });
    renderScreen(<QuoteCreate />, "SALES_STAFF");
    await screen.findByText("Ly 12oz xanh");
    expect(await within(summary()).findByText(/500\.000\.000/)).toBeInTheDocument();
    expect(within(summary()).getByText(/320\.000\.000/)).toBeInTheDocument();
    expect(within(summary()).getByText(/7\.048\.620 .* quá hạn/)).toBeInTheDocument();
  });

  it("'Lưu và gửi' with no address yet: names the FIRST missing condition (address), saves nothing", async () => {
    const user = userEvent.setup();
    const api = renderCreate();
    await screen.findByText("Ly 12oz xanh");
    await pickProject(user);
    await user.type(screen.getByLabelText(/Số thùng/), "60");
    await user.type(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" }), "1150000");
    // GIAO-DIEN §1.2: Lưu / Lưu và gửi sit in the sticky bottom bar, not in the summary column.
    await user.click(screen.getByRole("button", { name: "Lưu và gửi khách" }));
    // Live run 03/12, bug 2 + vòng kiểm 3 (S2): the form says what is missing before saving — the first condition of
    // "Đủ điều kiện gửi khách" (address → warehouse → estimate → surcharges), not "Bấm Ước tính" while the estimate
    // cannot run yet.
    expect(await screen.findByText("Chọn địa chỉ giao trước khi gửi báo giá.")).toBeInTheDocument();
    expect(
      screen.queryByText(QUOTE_FREIGHT_ERROR_MESSAGES.QUOTE_SHIPPING_ESTIMATE_MISSING),
    ).toBeNull();
    expect(api.post).not.toHaveBeenCalledWith("/quotes", expect.anything());
    expect(replace).not.toHaveBeenCalled();
  });

  it("the customer-SKU load error has a retry button", async () => {
    const user = userEvent.setup();
    let fail = true;
    renderCreate(() => {
      if (fail) throw apiError(500, "INTERNAL_ERROR");
      return [SKU_ROW];
    });
    expect(await screen.findByText(/Không tải được SKU riêng của khách\./)).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("Ly 12oz xanh")).toBeInTheDocument();
  });
});
