import { describe, expect, it } from "vitest";

import { ADMIN_ROUTES, ORDER_STATUSES } from "@/constants";

import { drawUpHrefFor } from "./production-link";

describe("drawUpHrefFor", () => {
  it.each(ORDER_STATUSES)("%s: chỉ đơn xác nhận hoặc chờ hàng có link", (status) => {
    const order = { orderId: "so-1", status, shippingWarehouseId: "wh-1", holdReason: null };
    expect(drawUpHrefFor(order, () => true)).toBe(
      status === "Confirmed" || status === "Awaiting Stock"
        ? ADMIN_ROUTES.productionScheduleDrawUpFor(order.orderId)
        : undefined,
    );
  });
  it("ẩn khi thiếu kho, tạm giữ hoặc thiếu quyền", () => {
    const order = {
      orderId: "so-1",
      status: "Confirmed",
      shippingWarehouseId: "wh-1",
      holdReason: null,
    } as const;
    expect(drawUpHrefFor({ ...order, shippingWarehouseId: null }, () => true)).toBeUndefined();
    expect(drawUpHrefFor({ ...order, holdReason: "DELIVERY_FAILED" }, () => true)).toBeUndefined();
    expect(drawUpHrefFor(order, () => false)).toBeUndefined();
  });
});
