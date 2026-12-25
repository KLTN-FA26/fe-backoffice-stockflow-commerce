import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CUSTOMER_PERMISSIONS, QUOTE_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { apiOrder } from "../__fixtures__/order";
import { ORDER_PERMISSION_SETS, mockOrderApiGet, renderOrderScreen } from "../__fixtures__/render";
import { installmentDue } from "../selectors";

import { OrderDetail } from "./OrderDetail";

import type { PermissionCode } from "@/lib/auth";
import type { RouteHandler } from "../__fixtures__/render";
import type { OrderDto } from "../types";
import { clickOrderDetailTab } from "../__fixtures__/render";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const DETAIL_PATH = `/orders/${apiOrder.orderId}`;
const QUOTE_ID = "6f3b5c1e-2d4a-4b8f-9c0d-1e2f3a4b5c6d";

async function renderDetail(
  order: OrderDto,
  routes: Record<string, RouteHandler> = {},
  permissions: PermissionCode[] = ORDER_PERMISSION_SETS.salesStaff,
) {
  mockOrderApiGet(permissions, {
    [DETAIL_PATH]: () => order,
    // Khối Hợp đồng không có quyền đọc ở bộ quyền này; lịch sử mặc định rỗng.
    ...routes,
  });
  await act(async () => {
    renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
  });
  await screen.findByRole("heading", { name: apiOrder.orderNumber });
}

afterEach(() => vi.restoreAllMocks());

describe("installmentDue", () => {
  it("reads the BE's dueDate, prefers its daysOverdue (R5-12), else counts from dueDate when overdue", () => {
    expect(installmentDue({ dueDate: "2026-11-20", daysOverdue: 2 }, "2026-11-23")).toEqual({
      dueDate: "2026-11-20",
      daysOverdue: 2,
    });
    expect(installmentDue({ dueDate: "2026-11-20", overdue: true }, "2026-11-23")).toEqual({
      dueDate: "2026-11-20",
      daysOverdue: 3,
    });
    expect(installmentDue({ dueDate: "2026-11-30", overdue: false }, "2026-11-23")).toEqual({
      dueDate: "2026-11-30",
      daysOverdue: 0,
    });
    expect(installmentDue({}, "2026-11-23")).toEqual({ dueDate: null, daysOverdue: 0 });
  });
});

describe("Order detail — round 5", () => {
  it("BO-UX-22 / L3: a draft says the next step (one strip) and hides warehouse and delivery cards", async () => {
    await renderDetail({ ...apiOrder, status: "DRAFT", allowPartialShipment: false }, {}, [
      ...ORDER_PERMISSION_SETS.salesStaff,
      SALES_CONTRACT_PERMISSIONS.read,
    ]);
    const strip = await screen.findByRole("region", { name: "Việc tiếp theo" });
    expect(within(strip).getByText("Sale:")).toBeInTheDocument();
    expect(within(strip).getByRole("link", { name: /Lập hợp đồng/ })).toHaveAttribute(
      "href",
      "#contract",
    );
    expect(screen.queryByRole("region", { name: "Giao một phần" })).not.toBeInTheDocument();
  });

  it("BO-UX-22: past the contract, the warehouse cards come back", async () => {
    await renderDetail({ ...apiOrder, status: "CONFIRMED", allowPartialShipment: false });
    await screen.findByRole("tab", { name: "Giao hàng" });
    clickOrderDetailTab("Giao hàng");
    expect(await screen.findByRole("region", { name: "Giao một phần" })).toBeInTheDocument();
    expect(screen.queryByText(/Bước tiếp theo:/)).not.toBeInTheDocument();
  });

  it("BO-UX-22: status and actions (header), then the order profile, then warehouse cards", async () => {
    await renderDetail({ ...apiOrder, status: "CONFIRMED", allowPartialShipment: false });
    await screen.findByRole("tab", { name: "Giao hàng" });
    clickOrderDetailTab("Giao hàng");
    const action = screen.getByRole("region", { name: "Thao tác đơn" });
    const info = screen.getByRole("region", { name: "Hồ sơ đơn hàng" });
    const partial = await screen.findByRole("region", { name: "Giao một phần" });
    expect(action.compareDocumentPosition(info) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(info.compareDocumentPosition(partial) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("BO-UX-22 / L-4: the company is under the order number, once, name and code apart; it opens the customer for whoever may read them", async () => {
    const order = { ...apiOrder, customerName: "Khách hàng demo", customerCode: "0399990001" };
    await renderDetail(order);
    // Said once on the page: the profile frame does not repeat it
    expect(screen.getByText("Khách hàng demo").tagName).toBe("SPAN");
    expect(screen.getByText("0399990001")).toBeInTheDocument();
  });

  it("BO-UX-22: whoever may read customers opens the customer from the order", async () => {
    await renderDetail({ ...apiOrder, customerName: "Khách hàng demo" }, {}, [
      ...ORDER_PERMISSION_SETS.salesStaff,
      CUSTOMER_PERMISSIONS.read,
    ]);
    expect(await screen.findByRole("link", { name: "Khách hàng demo" })).toHaveAttribute(
      "href",
      `/admin/customers/${apiOrder.customerId}`,
    );
  });

  it("BO-UX-25: an order converted from a quote links back to it (R5-7), as text for whoever cannot open quotes", async () => {
    const order = { ...apiOrder, sourceQuoteId: QUOTE_ID, sourceQuoteNumber: "QT-0012" };
    await renderDetail(order, {}, [
      ...ORDER_PERMISSION_SETS.salesStaff,
      QUOTE_PERMISSIONS.viewPage,
    ]);
    expect(await screen.findByRole("link", { name: "QT-0012" })).toHaveAttribute(
      "href",
      `/admin/quotes/${QUOTE_ID}`,
    );
  });

  it("AUTH-8: the source quote is plain text without quotes:VIEW_PAGE, never a link into a 403 page", async () => {
    await renderDetail({ ...apiOrder, sourceQuoteId: QUOTE_ID, sourceQuoteNumber: "QT-0012" });
    expect(screen.getByText("QT-0012")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "QT-0012" })).not.toBeInTheDocument();
  });

  it("BO-UX-23 / GIAO-DIEN §4.2: a line row reads cartons, pieces, its design name and price unit", async () => {
    await renderDetail({
      ...apiOrder,
      lines: [
        {
          ...apiOrder.lines[0],
          lineId: "l-1",
          sku: "LY-12OZ",
          quantity: 60_000,
          cartons: 60,
          unitsPerCarton: 1000,
          designName: "Ly logo Tết",
          reservationIds: [],
          unitPrice: 1150,
          lineTotal: 69_000_000,
        },
      ],
    });
    const line = screen.getByRole("row", { name: /LY-12OZ/ });
    expect(within(line).getByText("60")).toBeInTheDocument();
    expect(within(line).getByText("60.000")).toBeInTheDocument();
    expect(within(line).getByText("Ly logo Tết")).toBeInTheDocument();
    expect(within(line).getByText("/cái")).toBeInTheDocument();
  });

  describe("what the customer has paid, at the top of the order (GET /installments/orders/{id})", () => {
    const READS = [...ORDER_PERMISSION_SETS.salesStaff, PAYMENT_INSTALLMENT_PERMISSIONS.read];
    const PLAN_PATH = `/installments/orders/${apiOrder.orderId}`;
    const plan = (
      over: Record<string, unknown> = {},
      installment: Record<string, unknown> = {},
    ) => ({
      paymentStatus: "PARTIALLY_PAID",
      total: 350_000,
      paid: 100_000,
      outstanding: 250_000,
      currency: "VND",
      installments: [
        {
          installmentId: "i-1",
          seq: 1,
          name: "Khi ký",
          amount: 350_000,
          paidAmount: 100_000,
          status: "DUE",
          dueDate: "2026-11-20",
          daysOverdue: 3,
          overdue: true,
          ...installment,
        },
      ],
      ...over,
    });
    const profile = () => within(screen.getByRole("region", { name: "Hồ sơ đơn hàng" }));

    it("BO-UX-24: collected, what is left and how many days late", async () => {
      await renderDetail(apiOrder, { [PLAN_PATH]: () => plan() }, READS);
      expect(await profile().findByText(/^Còn 250\.000/)).toBeInTheDocument();
      // Not every đồng that is left has to be late: the days belong to an installment, not to the sum
      expect(profile().getByText("Có đợt quá hạn 3 ngày")).toBeInTheDocument();
      expect(profile().getByText("Đã thu")).toBeInTheDocument();
      expect(profile().getByText(/^100\.000/)).toBeInTheDocument();
    });

    it("nothing overdue: only what is left; paid in full says so", async () => {
      await renderDetail(
        apiOrder,
        { [PLAN_PATH]: () => plan({}, { dueDate: null, daysOverdue: 0, overdue: false }) },
        READS,
      );
      expect(await profile().findByText(/^Còn 250\.000/)).toBeInTheDocument();
      expect(profile().queryByText(/quá hạn/)).not.toBeInTheDocument();
    });

    it("paid in full says so", async () => {
      await renderDetail(
        apiOrder,
        {
          [PLAN_PATH]: () =>
            plan(
              { paymentStatus: "PAID", paid: 350_000, outstanding: 0 },
              { status: "PAID", overdue: false, daysOverdue: 0 },
            ),
        },
        READS,
      );
      expect(await profile().findByText("Đã thu đủ")).toBeInTheDocument();
      expect(profile().queryByText(/^Còn/)).not.toBeInTheDocument();
    });

    it("a cancelled order closes its installments, which is not the customer having paid in full", async () => {
      await renderDetail(
        { ...apiOrder, status: "CANCELLED" },
        {
          [PLAN_PATH]: () =>
            plan(
              { paymentStatus: "PAID", paid: 100_000, outstanding: 0 },
              { status: "CANCELLED", overdue: false, daysOverdue: 0 },
            ),
        },
        READS,
      );
      expect(await profile().findByText(/^100\.000/)).toBeInTheDocument();
      expect(profile().queryByText("Đã thu đủ")).not.toBeInTheDocument();
    });

    it("a failed load says so instead of looking like an order without money", async () => {
      await renderDetail(
        apiOrder,
        {
          [PLAN_PATH]: () => {
            throw new ApiError(500, "INTERNAL_ERROR", "down");
          },
        },
        READS,
      );
      expect(await profile().findByText("Không tải được")).toBeInTheDocument();
    });

    it("no plan yet (404) or no payment-installments:READ: no cell, nothing asked without the right", async () => {
      await renderDetail(
        apiOrder,
        {
          [PLAN_PATH]: () => {
            throw new ApiError(404, "NOT_FOUND", "no plan");
          },
        },
        READS,
      );
      await waitFor(() => expect(profile().queryByText("Đã thu")).not.toBeInTheDocument());
    });

    it("without payment-installments:READ there is no cell and nothing is asked", async () => {
      await renderDetail(apiOrder);
      expect(profile().queryByText("Đã thu")).not.toBeInTheDocument();
      expect(vi.mocked(api.get).mock.calls.some(([url]) => url === PLAN_PATH)).toBe(false);
    });
  });
});
