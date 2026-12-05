/**
 * Mock routes của soát luồng 03/12 (BE-API L5, L7) — hai hàng việc tay đôi sau hợp đồng, cùng nguồn với `releaseReadiness`
 * của trang đơn (`mock-order-flow.ts`). Chỉ dùng khi USE_MOCK=true.
 *
 * - GET /orders/releasable-batches?limit&status — `sales-order-releases:UPDATE`: đơn mà kho xuất kho được ngay
 *   (`status` bỏ trống / RELEASABLE, `state` RELEASABLE); `status=ALL` như BE thêm đợt đã xuất kho — mock không giữ lịch sử
 *   xuất kho nên không có dòng RELEASED. Đơn vừa đổi trước (mock không có dấu thời gian: giữ thứ tự cửa sổ). Đăng ký TRƯỚC
 *   module đơn (segment tĩnh, `/orders/:id` sẽ nuốt nếu sau).
 * - GET /production-schedule/short-batches?limit — `production-schedule:READ`: đợt thiếu hàng chưa có đơn sản xuất phủ,
 *   `awaitingShippingWarehouse` = đơn chưa chọn kho xuất.
 * - GET /production-schedule — `production-schedule:READ`: `shortBatches` như trên (mock không có lịch đơn sản xuất).
 * - GET /production-progress?view — `production-schedule:READ` (HOP-DONG-API-1 G-1): mock không dựng tiến độ đơn, nên trả
 *   trang rỗng `{ rows, orderCount: 0 }`; trước đây không có route, ô "Đơn có nguy cơ trễ hạn" báo "Không tải được"
 *   (vòng kiểm 3 M1). `view` lạ → 400 VALIDATION_FAILED như BE.
 */

import { ORDER_PERMISSIONS, PRODUCTION_SCHEDULE_PERMISSIONS } from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import { allFlowOrders, mockReleaseReadiness, mockShortBatches } from "./mock-order-flow";
import { chosenShippingOf } from "./mock-order-shipping-warehouse";
import { fail, ok, queryOf } from "./mock-route-utils";
import { hasMockPermission } from "./mock-routes-order-schedule";
import { backendStatus } from "./mock-routes-orders-store";

import type { AxiosRequestConfig } from "axios";

const PROGRESS_VIEWS = ["ALL", "WAITING_STOCK", "AWAITING_SAMPLE", "AT_RISK"];

const forbidden = () => fail(403, "FORBIDDEN", "Access denied");

function limitOf(config: AxiosRequestConfig, max: number): number | null {
  const raw = queryOf(config).get("limit");
  const limit = raw === null ? 20 : Number(raw);
  return Number.isInteger(limit) && limit >= 1 && limit <= max ? limit : null;
}

export const earliest = (a: string | null, b: string | null) =>
  (a ?? "9999").localeCompare(b ?? "9999");

export async function shortBatches() {
  const items = (await allFlowOrders(backendStatus)).flatMap(mockShortBatches);
  return items.sort((a, b) => earliest(a.windowStart, b.windowStart));
}

export function registerOrderFlowMockRoutes(): void {
  registerMockRoute("GET", "/orders/releasable-batches", async (config) => {
    if (!(await hasMockPermission(ORDER_PERMISSIONS.release))) return forbidden();
    const limit = limitOf(config, 100);
    if (limit === null) return fail(400, "VALIDATION_FAILED", "limit must be between 1 and 100");
    const status = queryOf(config).get("status");
    if (status !== null && status !== "RELEASABLE" && status !== "ALL")
      return fail(400, "VALIDATION_FAILED", "status must be RELEASABLE or ALL");
    const { warehouses } = await import("@/lib/mock-data");
    const items = (await allFlowOrders(backendStatus))
      .map((order) => ({ order, readiness: mockReleaseReadiness(order) }))
      .filter(({ readiness }) => readiness.releasable)
      .map(({ order, readiness }) => {
        const batch = order.batches.find((b) => b.batchId === readiness.deliveryBatchId);
        const warehouse = warehouses.find(
          (w) => w.warehouseId === chosenShippingOf(order.orderId)?.warehouseId,
        );
        return {
          orderId: order.orderId,
          orderNumber: order.orderNumber,
          customerId: order.customerId,
          customerName: order.customerName,
          warehouseId: warehouse?.warehouseId ?? null,
          warehouseCode: warehouse?.code ?? null,
          warehouseName: warehouse?.name ?? null,
          kind: readiness.kind,
          deliveryBatchId: readiness.deliveryBatchId,
          batchSeq: readiness.batchSeq,
          windowStart: batch?.windowStart ?? null,
          windowEnd: batch?.windowEnd ?? null,
          cartons: readiness.neededCartons,
          state: "RELEASABLE",
          releasedAt: null,
        };
      })
      .sort((a, b) => earliest(a.windowStart, b.windowStart));
    return ok({ total: items.length, truncated: false, items: items.slice(0, limit) });
  });

  registerMockRoute("GET", "/production-schedule/short-batches", async (config) => {
    if (!(await hasMockPermission(PRODUCTION_SCHEDULE_PERMISSIONS.read))) return forbidden();
    const limit = limitOf(config, 200);
    if (limit === null) return fail(400, "VALIDATION_FAILED", "limit must be between 1 and 200");
    const items = await shortBatches();
    return ok({
      total: items.length,
      awaitingShippingWarehouse: items.filter((item) => item.awaitingShippingWarehouse).length,
      // Như BE: chỉ đếm đợt đã có kho xuất mà đơn đang tạm giữ (total − chờ kho − tạm giữ = lập được ngay)
      onHold: items.filter((item) => item.shippingWarehouseId && item.holdReason != null).length,
      truncated: false,
      items: items.slice(0, limit),
    });
  });

  registerMockRoute("GET", "/production-progress", async (config) => {
    if (!(await hasMockPermission(PRODUCTION_SCHEDULE_PERMISSIONS.read))) return forbidden();
    const query = queryOf(config);
    const view = query.get("view") ?? "ALL";
    if (!PROGRESS_VIEWS.includes(view))
      return fail(400, "VALIDATION_FAILED", `Unknown view ${view}`);
    const size = Number(query.get("size") ?? 20);
    const rows = {
      items: [],
      totalElements: 0,
      page: 0,
      size,
      totalPages: 0,
      hasNext: false,
      hasPrevious: false,
    };
    return ok({ rows, orderCount: 0 });
  });

  registerMockRoute("GET", "/production-schedule", async () => {
    if (!(await hasMockPermission(PRODUCTION_SCHEDULE_PERMISSIONS.read))) return forbidden();
    return ok({ productionOrders: [], shortBatches: await shortBatches(), truncated: false });
  });
}
