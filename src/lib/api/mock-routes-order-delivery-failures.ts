/**
 * Mock routes — ca giao thất bại + thẻ "Giao thiếu N thùng" (hợp đồng API P7 §A, §C, P8 §L), đóng phần thất lạc
 * (Q-12) và phí do Kế toán nhập (HOP-DONG-API-L6 §D, §E). Chỉ dùng khi USE_MOCK=true.
 *
 * Mock không dựng ca / thẻ: BE mở ca khi tài xế ghi shipment `DELIVERY_FAILED` và lập thẻ khi shipment `DELIVERED_WITH_
 * EXCEPTIONS` — luồng mà mock chưa có, không bịa. Danh sách luôn rỗng; mọi lệnh trên ca / thẻ lạ trả 404 như BE
 * (`DELIVERY_FAILURE_CASE_NOT_FOUND`, `SHORTFALL_CARD_NOT_FOUND`); đóng phần thất lạc trả 409
 * ORDER_SHIPMENT_NOT_LOST_CLOSABLE. Endpoint đã bỏ không còn route — gọi tới là lỗi như BE: D58 (`/redelivery`,
 * `/redelivery-withdrawal`, `/cancellation`) và GT-43 (hợp đồng API P8 §L1: huỷ bớt `/reductions/:id/reversal`).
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
  // D58 §2.L: phí giao lại phải hoàn — không có ca → rỗng
  registerMockRoute("GET", "/orders/delivery-failures/refunds-owed", async () => ok([]));
  // P7 §C: việc chờ thực hiện của Sale
  registerMockRoute("GET", "/orders/shortfall-cards", async () => ok([]));
  // HOP-DONG-API-L6 §D, §E: danh sách chờ Kế toán nhập phí — mock không dựng ca / lần đổi địa chỉ sau ký → rỗng
  registerMockRoute("GET", "/orders/delivery-failures/fees-pending", async () => ok([]));
  registerMockRoute("GET", "/orders/address-changes/surcharges-pending", async () => ok([]));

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
    "/orders/:id/delivery-failures/:caseId/decisions/:decisionId/fee",
    onOrder(caseNotFound),
  );
  registerMockRoute(
    "POST",
    "/orders/:id/delivery-failures/:caseId/redelivery-fee-refunds",
    onOrder(caseNotFound),
  );
  // Không có lần đổi địa chỉ nào trong mock → 404 NOT_FOUND như BE với lần đổi lạ
  registerMockRoute("POST", "/orders/:id/address-changes/:changeId/surcharge", async () =>
    orderNotFound(),
  );
  registerMockRoute(
    "POST",
    "/orders/:id/shortfall-cards/:cardId/execution",
    onOrder(() => fail(404, "SHORTFALL_CARD_NOT_FOUND", "Shortfall card not found")),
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
