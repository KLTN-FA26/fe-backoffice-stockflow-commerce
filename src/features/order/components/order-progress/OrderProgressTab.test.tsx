/**
 * Tab "Tiến độ" của chi tiết đơn (BE `GET /fulfillment/orders/{orderId}/progress`, `sales-orders:READ`): mỗi đợt một
 * khung, mười bước chỉ đọc; mọi trạng thái tải / rỗng / lỗi; tab ẩn khi không có quyền đọc đơn.
 */
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ORDER_PROGRESS_STEPS } from "@/constants/quote-costing";

import { ApiError } from "@/lib/api/error";

import { DETAIL_PATH } from "../../__fixtures__/detail";
import { apiOrderWith } from "../../__fixtures__/order";
import {
  mockOrderApiGet,
  ORDER_PERMISSION_SETS,
  renderOrderScreen,
} from "../../__fixtures__/render";
import { toOrder } from "../../order-mapper";
import { useContractWork } from "../contract/useContractWork";
import { OrderDetail } from "../OrderDetail";
import { OrderDetailTabs } from "../OrderDetailTabs";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const order = apiOrderWith({ status: "SHIPPED" });
const PROGRESS = `/fulfillment/orders/${order.orderId}/progress`;

const batch = (seq: number, overrides: Record<string, Record<string, unknown>> = {}) => ({
  batchId: `0b6f7c1e-0000-4f1a-9a77-00000000000${seq}`,
  seq,
  windowStart: "2026-12-20",
  windowEnd: "2026-12-23",
  state: "IN_DELIVERY",
  late: seq === 2,
  steps: ORDER_PROGRESS_STEPS.map((key) => ({ key, state: "DONE", ...overrides[key] })),
});

/** Sau bàn giao BE có thể báo hai bước cùng đang làm (lỗi đã biết phía BE) — màn hiện đúng như vậy. */
const progress = {
  orderId: order.orderId,
  orderNumber: order.orderNumber,
  orderStatus: "SHIPPED",
  batches: [
    batch(1, {
      DEPARTED: { state: "CURRENT", holder: { role: "WAREHOUSE" } },
      IN_TRANSIT: { state: "CURRENT", holder: { role: "DRIVER", userName: "Trần Văn Bình" } },
      DELIVERED: { state: "TODO", expectedAt: "2026-12-23" },
    }),
    batch(2, {
      PRODUCTION: {
        state: "CURRENT",
        holder: { role: "PRODUCTION_COORDINATOR" },
        stuckReason: "PRODUCTION_LATE",
      },
      RECEIVING: { state: "TODO" },
    }),
  ],
};

async function renderTab(handler: () => unknown) {
  mockOrderApiGet(ORDER_PERMISSION_SETS.readOnly, {
    [DETAIL_PATH]: () => order,
    [PROGRESS]: handler,
  });
  await act(async () => {
    renderOrderScreen(
      <OrderDetail params={Promise.resolve({ id: order.orderId })} />,
      "?tab=progress",
    );
  });
}

/** The order's tabs for someone without any right on it. */
function TabsOfOutsider() {
  const read = toOrder(order);
  const can = () => false;
  return (
    <OrderDetailTabs
      order={read}
      can={can}
      fulfilmentStage={false}
      settlement={null}
      returns={null}
      waiting={{ cancellationRequests: 0, deliveryFailures: 0, shortfalls: 0, retry: null }}
      work={useContractWork(read, can)}
    />
  );
}

describe("OrderProgressTab", () => {
  it("one panel per batch, ten read-only steps, every CURRENT step shown as current", async () => {
    const user = userEvent.setup();
    await renderTab(() => progress);
    expect(await screen.findByRole("tab", { name: "Tiến độ", selected: true })).toBeInTheDocument();
    const first = await screen.findByRole("region", { name: "Đợt 1" });
    // Mười bước gập lại một hàng, bước đang làm luôn hiện; bấm "+N bước" để xem hết
    const folded = within(first).getAllByRole("listitem");
    expect(folded.length).toBeLessThan(10);
    expect(folded.filter((s) => s.getAttribute("aria-current") === "step")).toHaveLength(2);
    await user.click(within(first).getByRole("button", { name: `+${10 - folded.length} bước` }));
    const steps = within(first).getAllByRole("listitem");
    expect(steps).toHaveLength(10);
    expect(steps.filter((s) => s.getAttribute("aria-current") === "step")).toHaveLength(2);
    expect(steps[8]).toHaveTextContent("Tài xế · Trần Văn Bình");
    expect(steps[9]).toHaveTextContent("Dự kiến 23/12/2026");
    expect(within(first).getByText("Cửa sổ giao 20/12/2026 – 23/12/2026")).toBeInTheDocument();
    expect(within(first).getAllByText("Đang giao")).toHaveLength(2); // batch state tag + IN_TRANSIT step
    // Chỉ đọc: ngoài nút gập các bước thì không có nút nào
    expect(within(first).getAllByRole("button")).toHaveLength(1);

    const second = screen.getByRole("region", { name: "Đợt 2" });
    expect(within(second).getByText("Trễ")).toBeInTheDocument();
    expect(within(second).getByText("Sản xuất trễ")).toBeInTheDocument();
    expect(within(second).getByText("Điều phối sản xuất")).toBeInTheDocument();
  });

  it("an order without batches reads as one whole-order panel", async () => {
    await renderTab(() => ({
      ...progress,
      batches: [
        { seq: 0, late: false, steps: ORDER_PROGRESS_STEPS.map((key) => ({ key, state: "TODO" })) },
      ],
    }));
    expect(await screen.findByRole("region", { name: "Cả đơn" })).toBeInTheDocument();
  });

  it("no batch at all: empty state", async () => {
    await renderTab(() => ({ ...progress, batches: [] }));
    expect(await screen.findByText("Chưa có tiến độ")).toBeInTheDocument();
  });

  it("404 (a warehouse outside the reader's scope) reads as not found, no retry", async () => {
    await renderTab(() => {
      throw new ApiError(404, "ORDER_NOT_FOUND", "Order not found");
    });
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Không có tiến độ");
    expect(within(alert).queryByRole("button", { name: "Thử lại" })).toBeNull();
  });

  it("a server error offers a retry", async () => {
    await renderTab(() => {
      throw new ApiError(500, "INTERNAL_ERROR", "boom");
    });
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });

  it("without sales-orders:READ the tab is hidden and a ?tab=progress URL falls back", async () => {
    mockOrderApiGet([], {});
    await act(async () => {
      renderOrderScreen(<TabsOfOutsider />, "?tab=progress");
    });
    expect(screen.queryByRole("tab", { name: "Tiến độ" })).toBeNull();
    expect(screen.getByRole("tab", { name: "Giao hàng", selected: true })).toBeInTheDocument();
  });
});
