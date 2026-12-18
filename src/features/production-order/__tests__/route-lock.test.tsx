/**
 * HOP-DONG-API 18/12 §8.3-8.4 (QUYET-DINH 18/12 bước 7): đơn bán theo phương án đã khoá lập Đơn sản xuất theo xưởng của
 * phương án — chỉ đọc, mỗi xưởng một đơn nháp; sửa nháp không đổi được đơn vị; chi tiết ghi "theo phương án đã khóa".
 * Đơn không có yêu cầu xin giá giữ cách chọn tự do (các test của ProductionSchedule).
 */
import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ORDER_PERMISSIONS, PRODUCTION_LABELS } from "@/constants";

import {
  bePage,
  PRODUCTION_ACTORS,
  producerDto,
  productionOrder,
} from "../__fixtures__/production-order";
import { shortBatch } from "../__fixtures__/schedule";
import { DrawUpForm } from "../components/draw-up/DrawUpForm";
import { ProductionOrderEditDialog } from "../components/edit/ProductionOrderEditDialog";
import { routeProducersOf } from "../route-api";

const D = PRODUCTION_LABELS.drawUp;
const ACTOR = [...PRODUCTION_ACTORS.coordinator, ORDER_PERMISSIONS.read];
const MP = { id: "pr-mp", code: "IN-MP", name: "In Minh Phát" };
const HA = { id: "pr-ha", code: "IN-HA", name: "In Hà An" };

const batch = shortBatch({
  salesOrderId: "so-r",
  shippingWarehouseId: "wh-1",
  shippingWarehouseCode: "HN01",
  lines: [
    { orderLineId: "ol-1", sku: "CUP-A", cartons: 4 },
    { orderLineId: "ol-2", sku: "CUP-B", cartons: 2 },
    { orderLineId: "ol-3", sku: "CUP-C", cartons: 1 },
  ],
});

function renderDrawUp(route: unknown) {
  const onDrawn = vi.fn();
  const spies = mockProductionApi(ACTOR, {
    get: { "/orders/so-r/route": () => route, "/producers": () => bePage([producerDto]) },
    post: { "/production-orders": () => productionOrder({ id: "po-new" }) },
  });
  renderProductionScreen(
    <DrawUpForm
      batch={batch}
      needBy={null}
      totals={{ lines: 3, cartons: 7, units: null }}
      onClose={vi.fn()}
      onDrawn={onDrawn}
    />,
  );
  return { ...spies, onDrawn, user: userEvent.setup() };
}

afterEach(() => vi.restoreAllMocks());

describe("routeProducersOf", () => {
  it("gộp theo xưởng, chỉ dòng còn thiếu của đợt, bỏ dòng không biết xưởng", () => {
    const route = {
      fromRoute: true,
      lines: [
        { orderLineId: "ol-1", sku: "CUP-A", producer: MP },
        { orderLineId: "ol-2", sku: "CUP-B", producer: HA },
        { orderLineId: "ol-3", sku: "CUP-C", producer: MP },
        { orderLineId: "ol-9", sku: "CUP-Z", producer: HA },
        { orderLineId: "ol-4", sku: "CUP-D", producer: null },
      ],
    };
    expect(routeProducersOf(route, ["ol-1", "ol-2", "ol-3", "ol-4"])).toEqual([
      { producer: MP, lines: 2 },
      { producer: HA, lines: 1 },
    ]);
  });
});

describe("lập Đơn sản xuất theo phương án đã khóa (§8.3)", () => {
  it("hai xưởng → xưởng chỉ đọc, mỗi xưởng một nút lập, gửi đúng producerId; không có ô chọn đơn vị", async () => {
    const { user, post, get } = renderDrawUp({
      fromRoute: true,
      lines: [
        { orderLineId: "ol-1", sku: "CUP-A", producer: MP },
        { orderLineId: "ol-2", sku: "CUP-B", producer: HA },
        { orderLineId: "ol-3", sku: "CUP-C", producer: MP },
      ],
    });
    expect(await screen.findByText(new RegExp(D.fromRoute))).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: D.producer })).toBeNull();
    await user.click(screen.getByRole("button", { name: D.submitFor("IN-HA") }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/production-orders", {
        salesOrderId: "so-r",
        deliveryBatchSeq: batch.seq,
        producerId: "pr-ha",
      }),
    );
    expect(screen.getByRole("button", { name: D.submitFor("IN-MP") })).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === "/producers")).toBe(false);
  });

  it("một xưởng → một nút 'Lập đơn nháp' gửi xưởng đó", async () => {
    const { user, post } = renderDrawUp({
      fromRoute: true,
      lines: batch.lines.map((line) => ({ ...line, producer: MP })),
    });
    const list = await screen.findByRole("listitem");
    expect(within(list).getByText(/IN-MP · In Minh Phát/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: D.submit }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/production-orders", {
        salesOrderId: "so-r",
        deliveryBatchSeq: batch.seq,
        producerId: "pr-mp",
      }),
    );
  });

  it("đơn không có yêu cầu xin giá → chọn đơn vị tự do như cũ", async () => {
    const { get } = renderDrawUp({ fromRoute: false, lines: [] });
    await waitFor(() => expect(get.mock.calls.some(([url]) => url === "/producers")).toBe(true));
    expect(screen.queryByText(new RegExp(D.fromRoute))).toBeNull();
    expect(screen.queryByRole("button", { name: D.submitFor(MP.code) })).toBeNull();
  });
});

describe("sửa nháp và chi tiết của đơn theo phương án (§8.4)", () => {
  it("đơn vị sản xuất chỉ đọc, ghi 'Theo phương án đã khóa'", async () => {
    const order = productionOrder({
      fromRoute: true,
      producerCode: "IN-MP",
      producerName: "In Minh Phát",
    });
    mockProductionApi(PRODUCTION_ACTORS.coordinator, {
      get: { "/producers": () => bePage([producerDto]) },
    });
    renderProductionScreen(<ProductionOrderEditDialog order={order} onClose={vi.fn()} />);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("IN-MP · In Minh Phát")).toBeInTheDocument();
    expect(within(dialog).getByText(PRODUCTION_LABELS.edit.producerFromRoute)).toBeInTheDocument();
    expect(
      within(dialog).queryByRole("combobox", { name: PRODUCTION_LABELS.edit.producer }),
    ).toBeNull();
  });
});
