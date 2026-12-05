/**
 * Soát luồng 03/12 — mock đi trọn tay đôi sau hợp đồng (qua axios thật + lớp api của FE): đơn Đã xác nhận chưa có kho →
 * `releaseReadiness` NO_SHIPPING_WAREHOUSE + đợt thiếu hàng "chờ Sale chọn kho"; Sale chọn kho thiếu hàng → Điều phối thấy
 * đợt cần lập, kho thấy 0/n; chọn kho đủ hàng → đợt vào "chờ xuất kho", xuất kho được; xuất kho xong → ra khỏi hàng việc.
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { WORK_QUEUE_API } from "@/constants/dashboard";
import { getOrder } from "@/features/order/api";
import { getDeliverySchedule } from "@/features/order/delivery-batch-api";
import { listReleasableBatches } from "@/features/order/releasable-batch-api";
import { releaseOrder } from "@/features/order/release-api";
import { chooseShippingWarehouse } from "@/features/order/shipping-warehouse-api";
import { api } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/auth-store";
import { orders, warehouses } from "@/lib/mock-data";

import { activateMockAdapter } from "./mock-adapter";
import { resetOrderMockStore } from "./mock-routes-orders";

const originalAdapter = api.defaults.adapter;

function actAs(userId: string) {
  useAuthStore.setState({
    user: {
      userId,
      fullName: "T",
      email: "t@t.vn",
      roles: [],
      username: "t",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    isAuthenticated: true,
    status: "authenticated",
  });
}

const confirmed = () => {
  const order = orders.find((o) => o.status === "Confirmed");
  if (!order) throw new Error("mock-data không có đơn Confirmed");
  return order;
};
const byCode = () =>
  warehouses.filter((w) => w.active).sort((a, b) => a.code.localeCompare(b.code));

async function shortOf(orderId: string) {
  const { data } = await api.get<{
    total: number;
    awaitingShippingWarehouse: number;
    onHold: number;
    items: {
      salesOrderId: string;
      awaitingShippingWarehouse: boolean;
      shortCartons: number;
      holdReason: string | null;
    }[];
  }>(WORK_QUEUE_API.shortBatches);
  return { ...data, mine: data.items.filter((item) => item.salesOrderId === orderId) };
}

beforeAll(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
});
beforeEach(() => actAs("USER-ADMIN-01"));
afterEach(() => resetOrderMockStore());
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

describe("mock — tay đôi Sale → Điều phối → Kho", () => {
  it("chưa chọn kho: chưa xuất kho được, đợt thiếu hàng xếp 'chờ Sale chọn kho'", async () => {
    const order = confirmed();
    const detail = await getOrder(order.orderId);
    expect(detail.shippingWarehouseId).toBeNull();
    expect(detail.releaseReadiness).toMatchObject({
      releasable: false,
      reason: "NO_SHIPPING_WAREHOUSE",
      batchSeq: 1,
      heldCartons: 0,
    });
    const short = await shortOf(order.orderId);
    expect(short.mine.length).toBeGreaterThan(0);
    expect(short.mine.every((item) => item.awaitingShippingWarehouse)).toBe(true);
    expect(short.onHold).toBeGreaterThanOrEqual(0);
    expect(short.mine.every((item) => item.holdReason == null)).toBe(true);
  });

  it("chọn kho thiếu hàng → Điều phối có đợt cần lập, kho chưa xuất được (ORDER_STOCK_NOT_HELD)", async () => {
    const order = confirmed();
    const empty = byCode()[2];
    if (!empty) throw new Error("mock cần ≥ 3 kho");
    await chooseShippingWarehouse({ orderId: order.orderId, warehouseId: empty.warehouseId });
    const detail = await getOrder(order.orderId);
    expect(detail.shippingWarehouseId).toBe(empty.warehouseId);
    expect(detail.shippingWarehouseName).toBe(empty.name);
    expect(detail.releaseReadiness).toMatchObject({
      releasable: false,
      reason: "ORDER_STOCK_NOT_HELD",
    });
    const short = await shortOf(order.orderId);
    expect(short.mine.some((item) => !item.awaitingShippingWarehouse)).toBe(true);
    await expect(
      releaseOrder({ id: order.orderId, warehouseId: empty.warehouseId }),
    ).rejects.toMatchObject({ code: "ORDER_STOCK_NOT_HELD" });
  });

  it("chọn kho đủ hàng → đợt 1 'đủ hàng, chờ xuất kho', xuất kho được rồi ra khỏi hàng việc", async () => {
    const order = confirmed();
    const full = byCode()[0];
    if (!full) throw new Error("mock cần kho");
    await chooseShippingWarehouse({ orderId: order.orderId, warehouseId: full.warehouseId });
    const detail = await getOrder(order.orderId);
    expect(detail.releaseReadiness).toMatchObject({ releasable: true, reason: null, batchSeq: 1 });
    const schedule = await getDeliverySchedule(order.orderId);
    expect(schedule.releaseReadiness?.releasable).toBe(true);
    expect(schedule.batches[0]?.lines.every((line) => line.heldCartons === line.cartons)).toBe(
      true,
    );
    const ready = await listReleasableBatches("RELEASABLE");
    expect(ready.items.map((item) => item.orderId)).toContain(order.orderId);

    await releaseOrder({ id: order.orderId, warehouseId: full.warehouseId });
    const after = await listReleasableBatches("RELEASABLE");
    expect(after.items.map((item) => item.orderId)).not.toContain(order.orderId);
    expect((await getOrder(order.orderId)).status).toBe("Ready to Fulfill");
  });
});
