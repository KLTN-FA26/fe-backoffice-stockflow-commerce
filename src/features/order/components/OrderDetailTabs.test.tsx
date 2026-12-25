/**
 * Tab của trang đơn: mở sẵn theo giai đoạn của đơn và người xem, mở đúng tab khi có đường dẫn tới một khối trong tab, và
 * số việc chờ quyết trên tab (cùng số với dải "Việc tiếp theo").
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CANCELLATION_REQUEST_PERMISSIONS,
  ORDER_PERMISSIONS,
  SALES_CONTRACT_PERMISSIONS,
} from "@/constants";
import { PAYMENT_RECEIPT_PERMISSIONS, PAYMENT_REFUND_PERMISSIONS } from "@/constants/payment";
import { ApiError } from "@/lib/api/error";

import { DETAIL_PATH } from "../__fixtures__/detail";
import { apiOrder, apiOrderWith, apiPartialOrder } from "../__fixtures__/order";
import { ORDER_PERMISSION_SETS, mockOrderApiGet, renderOrderScreen } from "../__fixtures__/render";
import {
  REQUESTS_PATH,
  WF4_PERMISSION_SETS,
  apiCancellationRequest,
  renderWf4Detail,
  requestPage,
} from "../__fixtures__/wf4";

import { defaultOrderTab, opensSection, orderTabs } from "../detail-tabs";
import { OrderDetail } from "./OrderDetail";

import type { PermissionCode } from "@/lib/auth";
import type { RouteHandler } from "../__fixtures__/render";
import type { Order } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

async function renderDetail(
  permissions: readonly PermissionCode[],
  routes: Record<string, RouteHandler>,
) {
  mockOrderApiGet(permissions, routes);
  await act(async () => {
    renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
  });
}

describe("defaultOrderTab — tab mở sẵn (GIAO-DIEN §4.2)", () => {
  const as = (codes: readonly PermissionCode[]) => (code: PermissionCode) => codes.includes(code);
  const sales = as([SALES_CONTRACT_PERMISSIONS.update]);
  const accountant = as([PAYMENT_RECEIPT_PERMISSIONS.create]);
  const admin = as([PAYMENT_RECEIPT_PERMISSIONS.create, SALES_CONTRACT_PERMISSIONS.update]);
  const order = (status: Order["status"], holdReason: Order["holdReason"] = null) => ({
    status,
    holdReason,
  });

  it.each([
    ["Draft", "contract"],
    ["Pending Contract", "contract"],
    ["Pending Payment", "contract"],
    ["Confirmed", "delivery"],
    ["Shipped", "delivery"],
    ["Completed", "delivery"],
    ["Cancelled", "returns"],
  ] as const)("Sale mở đơn %s → tab %s", (status, tab) => {
    expect(defaultOrderTab(order(status), sales)).toBe(tab);
    expect(defaultOrderTab(order(status), admin)).toBe(tab);
  });

  it("đơn giữ vì công nợ là việc của hợp đồng; giữ vì lý do khác thì xem giao hàng", () => {
    expect(defaultOrderTab(order("On Hold", "CREDIT"), sales)).toBe("contract");
    expect(defaultOrderTab(order("On Hold", "ADDRESS"), sales)).toBe("delivery");
  });

  it("Kế toán (ghi phiếu thu, không sửa hợp đồng) mở đơn vì tiền, ở mọi giai đoạn", () => {
    for (const status of ["Confirmed", "Shipped", "Completed", "Cancelled"] as const)
      expect(defaultOrderTab(order(status), accountant)).toBe("contract");
  });
});

describe("orderTabs — a tab that would open on nothing is left out (backoffice-erp-ui B12)", () => {
  const as = (codes: readonly PermissionCode[]) => (code: PermissionCode) => codes.includes(code);
  const running = { cancellation: null } as Pick<Order, "cancellation">;
  const cancelled = { cancellation: {} } as Pick<Order, "cancellation">;

  it("the production coordinator and the warehouse manager read no contract, installment, invoice or refund", () => {
    const reader = as([ORDER_PERMISSIONS.viewPage, ORDER_PERMISSIONS.read]);
    expect(orderTabs(running, reader)).toEqual(["delivery", "progress", "history"]);
    // Why the order was cancelled is on the order itself: whoever opens it reads that
    expect(orderTabs(cancelled, reader)).toEqual(["delivery", "progress", "returns", "history"]);
  });

  it("one of the four is enough for the money tab; a section is a link only where its tab is", () => {
    const accountant = as([ORDER_PERMISSIONS.read, PAYMENT_REFUND_PERMISSIONS.read]);
    expect(orderTabs(running, accountant)).toContain("contract");
    expect(opensSection("#payment", running, accountant)).toBe(true);
    expect(opensSection("#cancellation-request", running, accountant)).toBe(false);
    const sales = as([CANCELLATION_REQUEST_PERMISSIONS.read]);
    expect(opensSection("#cancellation-request", running, sales)).toBe(true);
  });
});

describe("OrderDetailTabs — đường dẫn tới một khối nằm trong tab", () => {
  const confirmed = apiOrderWith({ status: "CONFIRMED" });
  // Sales as the BE seeds the role: the contract and the cancellation requests are theirs to read
  const SALES = [
    ...ORDER_PERMISSION_SETS.salesStaff,
    SALES_CONTRACT_PERMISSIONS.read,
    CANCELLATION_REQUEST_PERMISSIONS.read,
  ];

  it.each([
    ["#contract", "Hợp đồng & thanh toán"],
    ["#payment", "Hợp đồng & thanh toán"],
    ["#cancellation-request", "Trả hàng & huỷ"],
  ])("mở đơn đã xác nhận với %s → tab '%s', không phải tab mặc định", async (hash, tab) => {
    window.history.replaceState(null, "", `/admin/orders/${apiOrder.orderId}${hash}`);
    await renderDetail(SALES, { [DETAIL_PATH]: () => confirmed });
    expect(await screen.findByRole("tab", { name: tab, selected: true })).toBeInTheDocument();
  });

  it("không có khối nào trên đường dẫn → tab mặc định", async () => {
    await renderDetail(SALES, { [DETAIL_PATH]: () => confirmed });
    expect(
      await screen.findByRole("tab", { name: "Giao hàng", selected: true }),
    ).toBeInTheDocument();
  });
});

describe("OrderDetailTabs — the address names the tab that was opened", () => {
  it("even the one the page opens on by itself: that one differs from viewer to viewer", async () => {
    mockOrderApiGet(ORDER_PERMISSION_SETS.salesStaff, {
      [DETAIL_PATH]: () => apiOrderWith({ status: "CONFIRMED" }),
    });
    const onUrlUpdate = vi.fn<(event: { queryString: string }) => void>();
    await act(async () => {
      renderOrderScreen(
        <OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />,
        "?tab=progress",
        onUrlUpdate,
      );
    });
    await userEvent.click(await screen.findByRole("tab", { name: "Giao hàng" }));
    await waitFor(() =>
      expect(onUrlUpdate).toHaveBeenLastCalledWith(
        expect.objectContaining({ queryString: "?tab=delivery" }),
      ),
    );
  });

  it("a tab of the address this viewer does not get → the one that shows the goods", async () => {
    mockOrderApiGet(ORDER_PERMISSION_SETS.warehouseManager, {
      [DETAIL_PATH]: () => apiOrderWith({ status: "CONFIRMED" }),
      [`${DETAIL_PATH}/delivery-batches`]: () => ({
        orderId: apiOrder.orderId,
        orderNumber: apiOrder.orderNumber,
        contractNumber: "HD-0001",
        batches: [],
      }),
    });
    await act(async () => {
      renderOrderScreen(
        <OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />,
        "?tab=contract",
      );
    });
    expect(
      await screen.findByRole("tab", { name: "Giao hàng", selected: true }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Hợp đồng & thanh toán" })).not.toBeInTheDocument();
  });
});

describe("OrderDetailTabs — a cancelled order read for its money", () => {
  it("says what was agreed above the installments, and leads to the reason", async () => {
    await renderDetail([...ORDER_PERMISSION_SETS.readOnly, PAYMENT_REFUND_PERMISSIONS.read], {
      [DETAIL_PATH]: () =>
        apiOrderWith({
          status: "CANCELLED",
          cancellation: {
            reasonCode: "CUSTOMER_REQUEST",
            reason: null,
            retainedAmount: 40_000,
            feeAmount: 65_000,
          },
        }),
    });
    await userEvent.click(await screen.findByRole("tab", { name: "Hợp đồng & thanh toán" }));
    const note = await screen.findByText(/Đơn đã huỷ/);
    expect(note).toHaveTextContent(/40\.000/);
    expect(note).toHaveTextContent(/65\.000/);
    await userEvent.click(within(note).getByRole("link", { name: "Xem lý do huỷ" }));
    expect(
      await screen.findByRole("tab", { name: "Trả hàng & huỷ", selected: true }),
    ).toBeInTheDocument();
  });
});

describe("OrderDetailTabs — số việc chờ quyết", () => {
  it("one that could not be read is said and can be tried again: an unknown count is not zero", async () => {
    let broken = true;
    await renderWf4Detail(WF4_PERMISSION_SETS.sales, {
      [REQUESTS_PATH]: () => {
        if (broken) throw new ApiError(500, "INTERNAL_ERROR", "down");
        return requestPage([apiCancellationRequest()]);
      },
      [`${DETAIL_PATH}/delivery-batches`]: () => ({
        orderId: apiOrder.orderId,
        orderNumber: apiOrder.orderNumber,
        contractNumber: "HD-0001",
        batches: [],
      }),
    });
    const strip = await screen.findByRole("region", { name: "Việc tiếp theo" });
    expect(await within(strip).findByText(/Không tải được yêu cầu huỷ/)).toBeInTheDocument();
    broken = false;
    await userEvent.click(within(strip).getByRole("button", { name: "Thử lại" }));
    expect(
      await within(strip).findByRole("link", { name: /Trả lời yêu cầu huỷ của khách/ }),
    ).toBeInTheDocument();
    expect(within(strip).queryByText(/Không tải được yêu cầu huỷ/)).not.toBeInTheDocument();
  });

  it("yêu cầu huỷ đang chờ: số trên tab và một dòng ở 'Việc tiếp theo' mở đúng tab đó", async () => {
    await renderWf4Detail(WF4_PERMISSION_SETS.sales, {
      [REQUESTS_PATH]: () =>
        requestPage([
          apiCancellationRequest(),
          // Yêu cầu đã trả lời không còn là việc
          apiCancellationRequest({ requestId: "r-0", status: "REJECTED" }),
        ]),
      [`${DETAIL_PATH}/delivery-batches`]: () => ({
        orderId: apiOrder.orderId,
        orderNumber: apiOrder.orderNumber,
        contractNumber: "HD-0001",
        batches: [],
      }),
    });
    const tab = await screen.findByRole("tab", { name: /^Trả hàng & huỷ\s*1$/ });
    expect(tab).toHaveAttribute("aria-selected", "false");
    const strip = await screen.findByRole("region", { name: "Việc tiếp theo" });
    await userEvent.click(
      within(strip).getByRole("link", { name: /Trả lời yêu cầu huỷ của khách/ }),
    );
    expect(await screen.findByRole("region", { name: "Yêu cầu huỷ của khách" })).toBeVisible();
    expect(screen.getByRole("tab", { name: /^Trả hàng & huỷ/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("ca giao thất bại chờ quyết và thẻ giao thiếu chưa thực hiện cộng lại trên tab Giao hàng", async () => {
    const shipment = { ...apiPartialOrder.shipments?.[0], status: "DELIVERY_FAILED" };
    const failure = (over: Record<string, unknown>) => ({
      caseId: "c-1",
      orderId: apiOrder.orderId,
      orderNumber: apiOrder.orderNumber,
      shipmentId: "s-1",
      failureReason: "CUSTOMER_ABSENT",
      status: "OPEN",
      // BE nói ca này đang chờ Sale quyết (`DeliveryFailureCaseResponse.awaitingDecision`), màn không tự suy
      awaitingDecision: true,
      legacy: false,
      overdue: false,
      goodsBack: true,
      allowedDecisions: ["REDELIVER_SEPARATE"],
      nextBatches: [],
      decisions: [],
      version: 1,
      ...over,
    });
    await renderDetail([ORDER_PERMISSIONS.viewPage, ORDER_PERMISSIONS.read], {
      [DETAIL_PATH]: () => apiOrderWith({ ...apiPartialOrder, shipments: [shipment] }),
      [`${DETAIL_PATH}/delivery-failures`]: () => [
        failure({}),
        failure({ caseId: "c-2", status: "CLOSED", awaitingDecision: false, allowedDecisions: [] }),
      ],
      [`${DETAIL_PATH}/shortfall-cards`]: () => [],
    });
    expect(await screen.findByRole("tab", { name: /^Giao hàng\s*1$/ })).toBeInTheDocument();
    expect(await screen.findByRole("region", { name: "Việc tiếp theo" })).toHaveTextContent(
      "Quyết định ca giao thất bại",
    );
  });

  it("người không đọc được yêu cầu huỷ lẫn trả hàng: không có tab, không hỏi", async () => {
    const spy = await renderWf4Detail(ORDER_PERMISSION_SETS.readOnly);
    expect(await screen.findByRole("tab", { name: "Giao hàng" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /Trả hàng & huỷ/ })).not.toBeInTheDocument();
    expect(spy.mock.calls.some(([url]) => url === REQUESTS_PATH)).toBe(false);
  });
});
