/**
 * Mock routes — lô hàng hoàn về (WF-05 GH-1 / BO-01, BE `DeliveryFailureController`). Chỉ dùng khi USE_MOCK=true.
 *
 * Mock không dựng hồ sơ: BE mở ca khi bên vận chuyển báo hoàn (D58), luồng mà mock chưa có — không bịa phiếu / ca. Danh sách luôn
 * rỗng; mọi lệnh trên ca lạ (chấm dứt, giao lại, rút quyết định, gợi ý phí, lịch sử gợi ý) trả 404
 * DELIVERY_FAILURE_CASE_NOT_FOUND như BE, chấm dứt khi chưa có ca trả 409 DELIVERY_FAILURE_INVALID_TRANSITION (đơn mock
 * không bao giờ giữ vì giao thất bại), đóng phần thất lạc trả 409 ORDER_SHIPMENT_NOT_LOST_CLOSABLE.
 *
 * Phải đăng ký TRƯỚC `/orders/:id` (`/orders/delivery-failures` là segment tĩnh).
 */

import { registerMockRoute } from "./mock-adapter";
import { fail, ok, pathParams } from "./mock-route-utils";
import { findOrder } from "./mock-routes-orders-store";

const orderNotFound = () => fail(404, "NOT_FOUND", "Resource not found");

export function registerOrderDeliveryFailureMockRoutes(): void {
  registerMockRoute("GET", "/orders/delivery-failures", async () => ok([]));
  // Vòng kiểm 3 S9: ô "Ca giao thất bại…" của trang chủ đếm qua endpoint này (BE `DeliveryFailureCountResponse`);
  // không có ca nào → 0, như danh sách rỗng ở trên
  registerMockRoute("GET", "/orders/delivery-failures/count", async () => ok({ count: 0 }));
  // D58 §2.L: không có ca → không có phí giao lại phải hoàn
  registerMockRoute("GET", "/orders/delivery-failures/refunds-owed", async () => ok([]));

  registerMockRoute("GET", "/orders/:id/delivery-failures", async (config) => {
    const order = await findOrder(pathParams(config).id ?? "");
    return order ? ok([]) : orderNotFound();
  });

  // Lệnh trên một ca (D58): mock không có ca nào → 404 như BE với ca lạ
  const caseRoutes = [
    ["POST", "/orders/:id/delivery-failures/:caseId/cancellation"],
    ["POST", "/orders/:id/delivery-failures/:caseId/redelivery"],
    ["POST", "/orders/:id/delivery-failures/:caseId/redelivery-withdrawal"],
  ] as const;
  for (const [method, path] of caseRoutes) {
    registerMockRoute(method, path, async (config) => {
      const order = await findOrder(pathParams(config).id ?? "");
      if (!order) return orderNotFound();
      return fail(404, "DELIVERY_FAILURE_CASE_NOT_FOUND", "Delivery failure case not found");
    });
  }

  // Đóng phần thất lạc (Q-12, F-5): đơn mock không có lô LOST → slot tải tệp và lệnh đều 409 như BE với lô không đóng được
  for (const path of [
    "/orders/:id/shipments/:shipmentId/lost-closure/evidence/uploads",
    "/orders/:id/shipments/:shipmentId/lost-closure",
  ]) {
    registerMockRoute("POST", path, async (config) => {
      const order = await findOrder(pathParams(config).id ?? "");
      if (!order) return orderNotFound();
      return fail(
        409,
        "ORDER_SHIPMENT_NOT_LOST_CLOSABLE",
        "This shipment cannot be closed as lost",
      );
    });
  }

  registerMockRoute("POST", "/orders/:id/delivery-failures/cancellation", async (config) => {
    const order = await findOrder(pathParams(config).id ?? "");
    if (!order) return orderNotFound();
    return fail(
      409,
      "DELIVERY_FAILURE_INVALID_TRANSITION",
      "This delivery failure case cannot take that step now",
    );
  });
}
