/**
 * Mock routes — ca giao thất bại + thẻ "Giao thiếu N thùng" (hợp đồng API P7 §A, §C) và đóng phần thất lạc (Q-12). Chỉ dùng
 * khi USE_MOCK=true.
 *
 * Mock không dựng ca / thẻ: BE mở ca khi tài xế ghi shipment `DELIVERY_FAILED` và lập thẻ khi shipment `DELIVERED_WITH_
 * EXCEPTIONS` — luồng mà mock chưa có, không bịa. Danh sách luôn rỗng; mọi lệnh trên ca / thẻ / bản ghi bớt lạ trả 404 như
 * BE (`DELIVERY_FAILURE_CASE_NOT_FOUND`, `SHORTFALL_CARD_NOT_FOUND`, `NOT_FOUND`); đóng phần thất lạc trả 409
 * ORDER_SHIPMENT_NOT_LOST_CLOSABLE. Endpoint D58 đã bỏ (`/redelivery`, `/redelivery-withdrawal`, `/cancellation`) không
 * còn route — gọi tới là lỗi như BE.
 *
 * Phải đăng ký TRƯỚC `/orders/:id` (`/orders/delivery-failures`, `/orders/shortfall-cards` là segment tĩnh).
 */

import { registerMockRoute } from "./mock-adapter";
import { fail, ok, pathParams } from "./mock-route-utils";
import { findOrder } from "./mock-routes-orders-store";

import type { AxiosRequestConfig } from "axios";

const orderNotFound = () => fail(404, "NOT_FOUND", "Resource not found");

/** Lệnh trên một đối tượng của đơn: đơn lạ → 404 NOT_FOUND; đơn có → lỗi riêng của lệnh. */
function onOrder(refuse: () => ReturnType<typeof fail>) {
  return async (config: AxiosRequestConfig) => {
    const order = await findOrder(pathParams(config).id ?? "");
    return order ? refuse() : orderNotFound();
  };
}

export function registerOrderDeliveryFailureMockRoutes(): void {
  registerMockRoute("GET", "/orders/delivery-failures", async () => ok([]));
  // Ô "Giao thất bại chưa quyết" của trang việc đếm qua endpoint này; không có ca nào → 0
  registerMockRoute("GET", "/orders/delivery-failures/count", async () => ok({ count: 0 }));
  // Ca cũ D58: phí giao lại phải hoàn tay — không có ca → rỗng
  registerMockRoute("GET", "/orders/delivery-failures/refunds-owed", async () => ok([]));
  // P7 §C: việc chờ thực hiện của Sale
  registerMockRoute("GET", "/orders/shortfall-cards", async () => ok([]));

  registerMockRoute("GET", "/orders/:id/delivery-failures", async (config) => {
    const order = await findOrder(pathParams(config).id ?? "");
    return order ? ok([]) : orderNotFound();
  });
  registerMockRoute("GET", "/orders/:id/shortfall-cards", async (config) => {
    const order = await findOrder(pathParams(config).id ?? "");
    return order ? ok([]) : orderNotFound();
  });

  const caseNotFound = () =>
    fail(404, "DELIVERY_FAILURE_CASE_NOT_FOUND", "Delivery failure case not found");
  registerMockRoute(
    "POST",
    "/orders/:id/delivery-failures/:caseId/decisions",
    onOrder(caseNotFound),
  );
  registerMockRoute(
    "POST",
    "/orders/:id/delivery-failures/:caseId/decisions/:decisionId/withdrawal",
    onOrder(caseNotFound),
  );
  registerMockRoute(
    "POST",
    "/orders/:id/shortfall-cards/:cardId/execution",
    onOrder(() => fail(404, "SHORTFALL_CARD_NOT_FOUND", "Shortfall card not found")),
  );
  registerMockRoute(
    "POST",
    "/orders/:id/reductions/:reductionId/reversal",
    onOrder(() => fail(404, "NOT_FOUND", "Resource not found")),
  );

  // Đóng phần thất lạc (Q-12, F-5): đơn mock không có lô LOST → slot tải tệp và lệnh đều 409 như BE với lô không đóng được
  for (const path of [
    "/orders/:id/shipments/:shipmentId/lost-closure/evidence/uploads",
    "/orders/:id/shipments/:shipmentId/lost-closure",
  ]) {
    registerMockRoute(
      "POST",
      path,
      onOrder(() =>
        fail(409, "ORDER_SHIPMENT_NOT_LOST_CLOSABLE", "This shipment cannot be closed as lost"),
      ),
    );
  }
}
