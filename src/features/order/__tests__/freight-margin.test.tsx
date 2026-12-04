/**
 * Order detail (pricing plan 2026-12-03 §4, §5; flow audit round 2 B7): "Lãi / lỗ vận chuyển" for
 * `reporting-freight-pnl:READ` only (owner decision 2026-12-04: Sales Manager, Accountant, System admin) — charged against the vehicle budget of the send, whole and per batch, and its
 * refusals in Vietnamese; and a CARTON_SURCHARGE fee line read with its parts (BE `OrderResponse.Fee`).
 */
import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { apiOrder } from "../__fixtures__/order";
import { OrderFinanceCard } from "../components/OrderFinanceCard";
import { OrderFreightMarginCard } from "../components/freight-margin/OrderFreightMarginCard";
import { toOrder } from "../order-mapper";
import { orderDtoSchema } from "../schemas";

import type { PermissionCode } from "@/lib/auth";

afterEach(() => vi.restoreAllMocks());

const ORDER_ID = "0f000000-0000-4000-8000-000000000001";
const URL = `/orders/${ORDER_ID}/freight-margin`;
const READ: PermissionCode = "reporting-freight-pnl:READ";
const BUDGET_READ: PermissionCode = "sales-freight-budget-settings:READ";
const MARGIN = {
  orderId: ORDER_ID,
  orderNumber: "SO-1",
  quoteId: null,
  quoteRevision: 2,
  budgetStatus: "PRICED",
  notPricedReason: null,
  contingencyPercent: 10,
  shippingFeeCharged: 3_200_000,
  vehicleCost: 2_900_000,
  vehicleBudget: 3_190_000,
  distanceFee: 3_200_000,
  margin: 10_000,
  marginPercent: 0.31,
  batches: [
    {
      batchNo: 1,
      charged: 1_700_000,
      vehicleCost: 1_450_000,
      vehicleBudget: 1_595_000,
      distanceFee: 1_650_000,
      margin: 105_000,
    },
    {
      batchNo: 2,
      charged: 1_500_000,
      vehicleCost: 1_450_000,
      vehicleBudget: 1_595_000,
      distanceFee: 1_550_000,
      margin: -95_000,
    },
  ],
};

function renderCard(answer: () => unknown, perms: readonly PermissionCode[] = [READ]) {
  const api = mockApi("ACCOUNTANT", { get: { [URL]: answer } }, { extra: perms });
  renderScreen(
    <OrderFreightMarginCard orderId={ORDER_ID} can={(code) => perms.includes(code)} />,
    "ACCOUNTANT",
  );
  return api;
}

describe("Lãi / lỗ vận chuyển của đơn (B7)", () => {
  it("thu khách so với ngân sách xe lúc gửi, có % dự phòng, phí theo khoảng cách và từng đợt", async () => {
    renderCard(() => MARGIN);
    const card = await screen.findByRole("region", { name: "Lãi / lỗ vận chuyển" });
    expect(within(card).getByText(/So với ngân sách xe lúc gửi báo giá \(bản 2\)/)).toBeVisible();
    expect(within(card).getByText("Phí vận chuyển thu khách").nextSibling).toHaveTextContent(
      "3.200.000",
    );
    expect(
      within(card).getByText("Ngân sách xe (ước tính + dự phòng 10%)").nextSibling,
    ).toHaveTextContent("3.190.000");
    // Vòng kiểm 3 (M3): BE `margin` = thu − ngân sách xe → gọi đúng tên; "thu − chi phí xe ước tính" là số riêng
    expect(
      within(card).getByText("Chênh lệch so với ngân sách xe", { selector: "dt" }).nextSibling,
    ).toHaveTextContent(/10\.000\s₫ \(0,31%\)/);
    expect(
      within(card).getByText("Thu − chi phí xe ước tính", { selector: "dt" }).nextSibling,
    ).toHaveTextContent("300.000");
    expect(within(card).getByText(/Chưa có chi phí xe thực/)).toBeVisible();
    expect(within(card).queryByText("Lãi / lỗ", { selector: "dt" })).toBeNull();
    expect(within(card).getByRole("row", { name: /Đợt 2/ })).toHaveTextContent("-95.000");
  });

  it("ngân sách chưa ra giá → nói lý do bằng tiếng Việt", async () => {
    renderCard(() => ({
      ...MARGIN,
      budgetStatus: "NOT_PRICED",
      notPricedReason: "TIMED_OUT",
      vehicleBudget: null,
      margin: null,
      marginPercent: null,
      batches: [],
    }));
    expect(
      await screen.findByText("Ngân sách xe chưa ra giá: hết thời gian xếp xe cho mọi loại xe."),
    ).toBeVisible();
  });

  it("409 CUSTOMER_OWNED_BY_OTHER_SALES → câu tiếng Việt, không phải câu của BE", async () => {
    renderCard(() => {
      throw apiError(409, "CUSTOMER_OWNED_BY_OTHER_SALES");
    });
    expect(
      await screen.findByText(
        "Khách này do Sale khác phụ trách — không xem được lãi / lỗ vận chuyển.",
      ),
    ).toBeVisible();
  });

  it("không có mã: không gọi, không hiện gì", () => {
    const api = renderCard(() => MARGIN, []);
    expect(screen.queryByRole("region", { name: "Lãi / lỗ vận chuyển" })).toBeNull();
    expect(api.get).not.toHaveBeenCalledWith(URL, expect.anything());
  });

  it("Sale chỉ đọc % dự phòng (sales-freight-budget-settings:READ), không có reporting-freight-pnl:READ → không gọi, không hiện", () => {
    const api = renderCard(() => MARGIN, [BUDGET_READ]);
    expect(screen.queryByRole("region", { name: "Lãi / lỗ vận chuyển" })).toBeNull();
    expect(api.get).not.toHaveBeenCalledWith(URL, expect.anything());
  });
});

describe("Dòng phụ phí theo thùng trên đơn", () => {
  it("đọc phần chi tiết khi BE gửi; thiếu thì chỉ số tiền", () => {
    const order = toOrder(
      orderDtoSchema.parse({
        ...apiOrder,
        fees: [
          {
            kind: "CARTON_SURCHARGE",
            sku: "LY-12OZ",
            amount: 90_000,
            taxRate: 10,
            taxAmount: 9_000,
            cartonSurchargePerCarton: 1500,
            cartonSurchargeReason: "Đơn ít thùng",
            cartons: 60,
          },
          { kind: "CARTON_SURCHARGE", sku: "LY-16OZ", amount: 30_000 },
        ],
      }),
    );
    mockApi("SALES_STAFF");
    renderScreen(<OrderFinanceCard order={order} can={() => false} />, "SALES_STAFF");
    expect(screen.getByText(/^1\.500\s₫\/thùng × 60 thùng · Đơn ít thùng$/)).toBeVisible();
    expect(screen.getAllByText(/Phụ phí theo thùng/)).toHaveLength(2);
  });
});
