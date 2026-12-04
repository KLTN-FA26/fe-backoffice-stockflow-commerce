/**
 * Sending a quote with the shipping fee (HOP-DONG-API shipping-fee-2026-12-01 §1.7–§1.8, §3.3 Q4/Q5): the send says what
 * is still missing before Sales click (address, warehouse, surcharges, an estimate matching the offer), the detail card
 * shows the budget and each sent snapshot and runs the estimate on a saved draft; action gating over three permission
 * sets (testing.md).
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
  SKU,
} from "../__fixtures__/quote-ds02";
import {
  ADDRESS_ID,
  BUDGET_PRICED,
  FREIGHT_READY,
  WAREHOUSE_ID,
} from "../__fixtures__/quote-freight";
import { QuoteShippingEstimateCard } from "../components/shipping-estimate/QuoteShippingEstimateCard";
import { quoteDtoSchema } from "../schemas";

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
const SE_URL = `${detailUrl}/shipping-estimates`;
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
      [SE_URL]: () => ({ sent: [] }),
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
    [
      { freight: { ...FREIGHT_READY.freight, matchesOffer: false } },
      "Hãy ước tính lại ngân sách vận chuyển: dòng hàng, số thùng từng đợt, địa chỉ hoặc kho đã đổi.",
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
    expect(within(list).getAllByRole("listitem")).toHaveLength(5);
    expect(list).toHaveTextContent("Mọi SKU có kích thước thùng");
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

  it("trạng thái cuối (CONVERTED) → không nút gửi, không nút ước tính", async () => {
    renderDetail({ ...QUOTE_ACCEPTED, ...FREIGHT_READY, status: "CONVERTED" });
    await screen.findByRole("heading", { name: /QT-20261120-9001/ });
    expect(screen.queryByRole("button", { name: /Gửi khách/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Ước tính ngân sách" })).toBeNull();
  });
});

describe("Thẻ ngân sách vận chuyển ở chi tiết (Q4)", () => {
  const SENT_QUOTE = quoteDtoSchema.parse({ ...QUOTE_ACCEPTED, ...FREIGHT_READY });
  const STALE_DRAFT = quoteDtoSchema.parse({
    ...READY,
    freight: { ...FREIGHT_READY.freight, matchesOffer: false },
  });

  it("ước tính mới nhất + bản chụp lúc gửi (ngân sách, phí, chênh lệch, nguồn giá) + bản chụp cũ (số xe)", async () => {
    mockApi("SALES_STAFF", {
      get: {
        [SE_URL]: () => ({
          latestBudget: BUDGET_PRICED,
          sent: [
            {
              revision: 2,
              plannedDeliveryBatches: 2,
              sentAt: "2099-11-12T06:00:00Z",
              sentByName: "Trần Sales",
              method: "BUDGET",
              status: "PRICED",
              routeKind: "INTRA_PROVINCE",
              contingencyPercent: 10,
              estimatedCost: 400000,
              budget: 440000,
              batches: BUDGET_PRICED.batches,
              shippingFee: 420000,
              surcharges: [{ sku: SKU, cartons: 60, surchargePerCarton: 7000, lineFee: 420000 }],
              difference: -20000,
              differencePercent: -4.55,
            },
            {
              revision: 1,
              plannedDeliveryBatches: 1,
              totals: { cartons: 40, volumeM3: 1.2, weightKg: 300 },
              sentAt: "2099-11-11T06:00:00Z",
              sentByName: "Trần Sales",
            },
          ],
        }),
      },
    });
    renderScreen(<QuoteShippingEstimateCard quote={SENT_QUOTE} />, "SALES_STAFF");
    const latest = await screen.findByRole("region", { name: "Lần ước tính gần nhất" });
    expect(within(latest).getByRole("table", { name: "Xe và giá từng đợt" })).toBeVisible();
    const sent = screen.getByRole("region", { name: "Bản chụp lúc gửi khách" });
    const [budgetSnapshot, legacy] = within(sent).getAllByRole("listitem");
    expect(budgetSnapshot).toHaveTextContent(
      /^Bản sửa 2 · gửi .* · Trần Sales · 2 đợt giao dự kiến/,
    );
    expect(budgetSnapshot).toHaveTextContent("Phí vận chuyển gửi khách420.000");
    expect(budgetSnapshot).toHaveTextContent("-20.000 ₫ (-4,55%)");
    expect(budgetSnapshot).toHaveTextContent("Bảng giá thuê xe");
    expect(legacy).toHaveTextContent("40 thùng");
    expect(legacy).toHaveTextContent("Không có số xe");
    // A sent quote is not estimated again.
    expect(screen.queryByRole("button", { name: "Ước tính ngân sách" })).toBeNull();
  });

  it("nháp đã lưu có ước tính không khớp → báo, và 'Ước tính ngân sách' gửi /budget theo đúng nháp", async () => {
    const api = mockApi("SALES_STAFF", {
      get: { [SE_URL]: () => ({ sent: [] }) },
      post: { "/quote-shipping-estimates/budget": () => BUDGET_PRICED },
    });
    renderScreen(<QuoteShippingEstimateCard quote={STALE_DRAFT} />, "SALES_STAFF");
    expect(
      await screen.findByText(
        "Ước tính đã lưu không còn khớp báo giá — ước tính lại trước khi gửi khách.",
      ),
    ).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Ước tính ngân sách" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/quote-shipping-estimates/budget", {
        quoteId: QUOTE_ID,
        customerId: CUSTOMER_ID,
        originWarehouseId: WAREHOUSE_ID,
        deliveryAddressId: ADDRESS_ID,
        plannedDeliveryBatches: 2,
        lines: [{ sku: SKU, cartons: 60, batchCartons: [30, 30] }],
      }),
    );
  });

  it("không có sales-quote-shipping-estimates:READ → không thẻ, không gọi Q4", async () => {
    const api = mockApi("ORDER_COORDINATOR");
    renderScreen(<QuoteShippingEstimateCard quote={SENT_QUOTE} />, "ORDER_COORDINATOR");
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
    );
    expect(screen.queryByText("Ngân sách vận chuyển")).toBeNull();
    expect(api.get.mock.calls.some(([url]) => url === SE_URL)).toBe(false);
  });
});
