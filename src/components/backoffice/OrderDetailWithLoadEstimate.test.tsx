/**
 * Chỗ ghép chi tiết đơn + "Ước tính xếp xe" (SCRUM-287 F3, HOP-DONG-API-1 §E5): hai feature không import chéo nhau, nên
 * đây là nơi duy nhất nối ước tính của `load-planning` vào khe `estimateSlot` của `order`. Test đi qua chuỗi thật: quyền BE
 * → thẻ "Xếp xe" (W-5 tình trạng ước tính ở kho xuất hiện tại) → nút → ngăn kéo (khung 3D thay bằng nút giả vì jsdom không
 * có WebGL).
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LOAD_ESTIMATE_PERMISSIONS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { apiEstimate } from "@/features/load-planning/__fixtures__/estimate";
import { DETAIL_PATH, HISTORY_PATH } from "@/features/order/__fixtures__/detail";
import { apiOrder, apiOrderAt } from "@/features/order/__fixtures__/order";
import {
  mockOrderApiGet,
  ORDER_PERMISSION_SETS,
  clickOrderDetailTab,
  renderOrderScreen,
} from "@/features/order/__fixtures__/render";

import { OrderDetailWithLoadEstimate } from "./OrderDetailWithLoadEstimate";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/features/load-planning/components/viewer/VehicleViewer", () => ({
  VehicleViewer: ({ layout }: { layout: { code: string } }) => (
    <div data-testid="viewer">{layout.code}</div>
  ),
}));

afterEach(() => vi.restoreAllMocks());

const ESTIMATES = "/fulfillment/load-estimates";
const ORDER_STATE = "/fulfillment/load-estimates/order-state";
const READ_ONLY_ESTIMATES = [...ORDER_PERMISSION_SETS.readOnly, LOAD_ESTIMATE_PERMISSIONS.read];
const ESTIMATORS = [
  ...ORDER_PERMISSION_SETS.readOnly,
  LOAD_ESTIMATE_PERMISSIONS.read,
  LOAD_ESTIMATE_PERMISSIONS.create,
];
const orderState = (patch: Record<string, unknown> = {}) => ({
  orderId: apiOrder.orderId,
  shippingWarehouseId: "wh-hn-01",
  current: apiEstimate(),
  ...patch,
});
const STALE = {
  estimateId: "est-old",
  warehouseId: "wh-hcm-01",
  warehouseCode: "HCM01",
  warehouseName: "Kho TP.HCM",
  createdAt: "2026-11-20T03:00:00Z",
};
const TYPES = "/fulfillment/vehicle-types";

async function renderScreen(
  status: Parameters<typeof apiOrderAt>[0],
  permissions: Parameters<typeof mockOrderApiGet>[0],
  state: () => unknown = () => orderState(),
) {
  const get = mockOrderApiGet(permissions, {
    [DETAIL_PATH]: () => apiOrderAt(status),
    [HISTORY_PATH]: () => [],
    [ESTIMATES]: () => apiEstimate(),
    [ORDER_STATE]: state,
    [TYPES]: () => ({
      items: [],
      page: 0,
      size: 200,
      totalElements: 0,
      totalPages: 0,
      hasNext: false,
      hasPrevious: false,
    }),
  });
  await act(async () => {
    renderOrderScreen(
      <OrderDetailWithLoadEstimate params={Promise.resolve({ id: apiOrder.orderId })} />,
    );
  });
  return get;
}

const orderStateCalls = (get: Awaited<ReturnType<typeof renderScreen>>) =>
  get.mock.calls.filter(([url]) => url === ORDER_STATE);

async function estimateCard() {
  await screen.findByRole("tab", { name: "Giao hàng" });
  clickOrderDetailTab("Giao hàng");
  return screen.findByRole("region", { name: "Xếp xe" });
}

describe("OrderDetailWithLoadEstimate", () => {
  it("đơn đã release + fulfillment-load-estimates:READ → thẻ Xếp xe đọc W-5, nói ước tính hiện hành; nút mở ngăn kéo", async () => {
    const get = await renderScreen("READY_TO_FULFILL", READ_ONLY_ESTIMATES);
    // Thẻ Xếp xe nằm ở tab "Giao hàng" của chi tiết đơn
    const card = await estimateCard();
    expect(
      await within(card).findByText(/^Ước tính hiện hành: 1 xe · tính lúc/),
    ).toBeInTheDocument();
    expect(orderStateCalls(get)[0]?.[1]).toMatchObject({ params: { orderId: apiOrder.orderId } });
    const user = userEvent.setup();
    await user.click(await within(card).findByRole("button", { name: "Ước tính xếp xe" }));

    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getAllByText("Ước tính — chỉ để tham khảo").length).toBeGreaterThan(0);
    expect(await within(drawer).findByTestId("viewer")).toHaveTextContent("40HC");
  });

  it("Sale (không có fulfillment-load-estimates:READ) → thẻ rỗng, KHÔNG gọi API ước tính (KE-HOACH §5.2)", async () => {
    const get = await renderScreen("READY_TO_FULFILL", ORDER_PERMISSION_SETS.salesStaff);
    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    clickOrderDetailTab("Giao hàng");
    // Thiếu quyền ước tính → thẻ Xếp xe rỗng, ẩn bằng `empty:hidden`
    expect(screen.getByRole("region", { name: "Xếp xe" })).toBeEmptyDOMElement();
    expect(screen.queryByRole("button", { name: "Ước tính xếp xe" })).not.toBeInTheDocument();
    expect(orderStateCalls(get)).toHaveLength(0);
    expect(get.mock.calls.some(([url]) => url === ESTIMATES)).toBe(false);
  });

  it("đổi kho sau khi đã ước tính (W-5 `stale`) + quyền tạo → báo ước tính cũ hết hiệu lực + nút 'Ước tính lại'", async () => {
    await renderScreen("CONFIRMED", ESTIMATORS, () =>
      orderState({ current: undefined, stale: STALE }),
    );
    const card = await estimateCard();
    expect(
      await within(card).findByText(
        "Ước tính cũ theo kho HCM01 (20/11/2026) đã hết hiệu lực — cần ước tính lại",
      ),
    ).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Ước tính lại" })).toBeInTheDocument();
  });

  it("ước tính cũ hết hiệu lực nhưng chỉ có quyền xem → báo, không có nút ước tính", async () => {
    await renderScreen("READY_TO_FULFILL", READ_ONLY_ESTIMATES, () =>
      orderState({ current: undefined, stale: STALE }),
    );
    const card = await estimateCard();
    expect(await within(card).findByText(/đã hết hiệu lực — cần ước tính lại/)).toBeInTheDocument();
    expect(within(card).queryByRole("button")).not.toBeInTheDocument();
  });

  it("chưa có ước tính ở kho xuất hiện tại → nói chưa có; người có quyền tạo thấy nút ước tính", async () => {
    await renderScreen("PACKED", ESTIMATORS, () => orderState({ current: undefined }));
    const card = await estimateCard();
    expect(
      await within(card).findByText("Đơn chưa có ước tính xếp xe ở kho xuất hiện tại."),
    ).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Ước tính xếp xe" })).toBeInTheDocument();
  });

  it.each([
    ["403 (quản lý kho của kho khác)", new ApiError(403, "OUT_OF_DATA_SCOPE", "x")],
    [
      "409 LOAD_ESTIMATE_WAREHOUSE_NOT_CHOSEN (đơn chưa có kho xuất)",
      new ApiError(409, "LOAD_ESTIMATE_WAREHOUSE_NOT_CHOSEN", "x"),
    ],
  ])("W-5 trả %s → thẻ ẩn, không báo lỗi", async (_name, error) => {
    const get = await renderScreen("CONFIRMED", ESTIMATORS, () => {
      throw error;
    });
    await estimateCard();
    await waitFor(() => expect(orderStateCalls(get).length).toBeGreaterThan(0));
    await waitFor(() =>
      expect(screen.getByRole("region", { name: "Xếp xe" })).toBeEmptyDOMElement(),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("lỗi khác (404 NOT_FOUND — không retry) → báo không tải được + Thử lại", async () => {
    await renderScreen("PICKING", READ_ONLY_ESTIMATES, () => {
      throw new ApiError(404, "NOT_FOUND", "x");
    });
    const card = await estimateCard();
    expect(await within(card).findByText(/Không tải được ước tính xếp xe/)).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });

  it("đơn đã giao xong (Delivered) → không có thẻ ước tính, không gọi W-5", async () => {
    const get = await renderScreen("DELIVERED", ESTIMATORS);
    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    clickOrderDetailTab("Giao hàng");
    expect(screen.queryByRole("region", { name: "Xếp xe" })).not.toBeInTheDocument();
    expect(orderStateCalls(get)).toHaveLength(0);
  });

  it("đơn CONFIRMED: nút ước tính nằm trong hộp thoại xuất kho, khoá tới khi chọn kho", async () => {
    mockOrderApiGet([...ORDER_PERMISSION_SETS.warehouseManager, LOAD_ESTIMATE_PERMISSIONS.create], {
      [DETAIL_PATH]: () => apiOrderAt("CONFIRMED"),
      [HISTORY_PATH]: () => [],
      "/warehouses": () => ({
        // Hai kho đang hoạt động: chỉ có một kho thì hộp Xuất kho chọn sẵn (R6), không còn trạng thái "chưa chọn kho"
        items: [
          { id: "wh-hn", prefix: "HN01", name: "Kho Hà Nội", status: "ACTIVE" },
          { id: "wh-hcm", prefix: "HCM1", name: "Kho Hồ Chí Minh", status: "ACTIVE" },
        ],
      }),
      [TYPES]: () => ({
        items: [],
        page: 0,
        size: 200,
        totalElements: 0,
        totalPages: 0,
        hasNext: false,
        hasPrevious: false,
      }),
    });
    await act(async () => {
      renderOrderScreen(
        <OrderDetailWithLoadEstimate params={Promise.resolve({ id: apiOrder.orderId })} />,
      );
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Xuất kho" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Ước tính xếp xe" }));
    // ngăn kéo mở TRÊN hộp thoại release (Radix ẩn hộp thoại bên dưới khỏi cây truy cập); chưa chọn kho nên khoá nút
    expect(
      await screen.findByText("Chọn kho xuất cho đơn trước khi ước tính."),
    ).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Ước tính" })).toBeDisabled();
  });
});
