/**
 * Mock routes — cho giao trước khi trả (accounting plan K5, BE `HandoverGrantController`, BE #646):
 *
 * - GET  /handover-grants?page&size                 nhật ký mọi đơn (tab "Cho giao trước" của Kế toán)
 * - GET  /orders/:id/handover-grants?page&size      nhật ký một đơn (chip trên lịch giao)
 *   Cả hai: `payment-installments:READ`, mới nhất trước, `size` trên 200 → 400.
 * - POST /orders/:id/delivery-batches/:batchId/handover-grants             {reason}  cho đợt giao trước
 * - POST /orders/:id/delivery-batches/:batchId/handover-grants/revocation           huỷ lần cho phép
 *   Cả hai: `sales-contracts:UPDATE`. Thứ tự kiểm như BE: quyền → lý do (1–500 ký tự) → đơn / đợt (404) → đơn đã kết
 *   thúc hoặc đợt đã rời đi (409) → đã có / chưa có lần cho phép (409) → đợt không "cho được" (409).
 *
 * Khối thanh toán của đợt (`grantable`, số phải thu) tính ở `mock-handover-grants.ts`, cùng nguồn với lịch giao.
 */

import { SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { HANDOVER_GRANT_MAX_PAGE_SIZE, PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";

import { registerMockRoute } from "./mock-adapter";
import {
  addHandoverGrant,
  liveHandoverGrant,
  mockBatchPayment,
  mockHandoverGrants,
  revokeHandoverGrant,
} from "./mock-handover-grants";
import { batchesOf, windowInForce } from "./mock-order-delivery-schedule";
import { bodyOf, fail, ok, pageOf, pathParams, queryOf, text } from "./mock-route-utils";
import { hasMockPermission, mockBatchState } from "./mock-routes-order-schedule";
import { backendStatus, findOrder } from "./mock-routes-orders-store";

import type { MockHandoverGrant } from "./mock-handover-grants";
import type { AxiosRequestConfig } from "axios";

/** BE `HandoverGrantService.ENDED`: đơn đã kết thúc — không cho, không huỷ. */
const ENDED = [
  "DELIVERED",
  "RETURN_REQUESTED",
  "RETURNED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
  "COMPLETED",
  "CANCELLED",
  "CLOSED",
];

const forbidden = () => fail(403, "FORBIDDEN", "Access denied");
const conflict = (message: string) => fail(409, "HANDOVER_GRANT_CONFLICT", message);
const batchNotFound = () =>
  fail(404, "DELIVERY_BATCH_NOT_FOUND", "Delivery batch not found on this order");

/** BE `HandoverGrantService.GrantView`: số đơn, số đợt và cửa sổ đang hiệu lực của đợt, tên người cho / huỷ. */
async function viewOf(grant: MockHandoverGrant) {
  const order = await findOrder(grant.orderId);
  const batch = order ? batchesOf(order).find((b) => b.batchId === grant.batchId) : undefined;
  const window = order && batch ? windowInForce(order.orderId, batch) : null;
  return {
    ...grant,
    orderNumber: order?.orderNumber ?? null,
    batchSeq: batch?.seq ?? null,
    batchWindowStart: window?.start ?? null,
    batchWindowEnd: window?.end ?? null,
    live: grant.revokedAt === null,
  };
}

async function listGrants(config: AxiosRequestConfig, orderId?: string) {
  if (!(await hasMockPermission(PAYMENT_INSTALLMENT_PERMISSIONS.read))) return forbidden();
  const q = queryOf(config);
  const page = Number(q.get("page") ?? 0);
  const size = Number(q.get("size") ?? 20);
  if (size > HANDOVER_GRANT_MAX_PAGE_SIZE)
    return fail(400, "VALIDATION_FAILED", `size is at most ${HANDOVER_GRANT_MAX_PAGE_SIZE}`, [
      { field: "size", message: `must be at most ${HANDOVER_GRANT_MAX_PAGE_SIZE}` },
    ]);
  const rows = mockHandoverGrants()
    .filter((g) => !orderId || g.orderId === orderId)
    .sort((a, b) => b.grantedAt.localeCompare(a.grantedAt));
  const paged = pageOf(rows, page, size);
  return ok({ ...paged, items: await Promise.all(paged.items.map(viewOf)) });
}

async function currentUser() {
  const { useAuthStore } = await import("@/lib/auth/auth-store");
  const user = useAuthStore.getState().user;
  return { userId: user?.userId ?? "", name: user?.fullName ?? null };
}

/** Đơn + đợt của lệnh cho / huỷ, hoặc lỗi theo thứ tự BE. */
async function target(config: AxiosRequestConfig) {
  const { id = "", batchId = "" } = pathParams(config);
  const order = await findOrder(id);
  if (!order) return { found: false as const, error: fail(404, "NOT_FOUND", "Resource not found") };
  const batch = batchesOf(order).find((b) => b.batchId === batchId);
  if (!batch) return { found: false as const, error: batchNotFound() };
  const state = mockBatchState(order, batch);
  if (ENDED.includes(backendStatus(order)) || state === "DELIVERED" || state === "CLOSED")
    return { found: false as const, error: conflict("Batch has left or order is closed") };
  return { found: true as const, order, batch, state };
}

async function grant(config: AxiosRequestConfig) {
  if (!(await hasMockPermission(SALES_CONTRACT_PERMISSIONS.update))) return forbidden();
  const reason = text(bodyOf(config).reason);
  if (!reason || reason.length > 500)
    return fail(400, "VALIDATION_FAILED", "A reason of 1 to 500 characters is required", [
      { field: "reason", message: "A reason of 1 to 500 characters is required" },
    ]);
  const found = await target(config);
  if (!found.found) return found.error;
  const { order, batch, state } = found;
  if (liveHandoverGrant(order.orderId, batch.batchId))
    return conflict("Batch already has a live grant");
  if (!mockBatchPayment(order.orderId, batch.batchId, state, false)?.handoverGrantable)
    return conflict("Only the batch's own money before delivery holds it back: nothing to grant");
  const by = await currentUser();
  const saved: MockHandoverGrant = {
    id: crypto.randomUUID(),
    orderId: order.orderId,
    batchId: batch.batchId,
    reason,
    grantedBy: by.userId,
    grantedByName: by.name,
    grantedAt: new Date().toISOString(),
    revokedBy: null,
    revokedByName: null,
    revokedAt: null,
  };
  addHandoverGrant(saved);
  return ok(await viewOf(saved), 201);
}

async function revoke(config: AxiosRequestConfig) {
  if (!(await hasMockPermission(SALES_CONTRACT_PERMISSIONS.update))) return forbidden();
  const found = await target(config);
  if (!found.found) return found.error;
  const live = liveHandoverGrant(found.order.orderId, found.batch.batchId);
  if (!live) return conflict("Batch has no live grant");
  return ok(await viewOf(revokeHandoverGrant(live, await currentUser())));
}

export function registerHandoverGrantMockRoutes(): void {
  registerMockRoute("GET", "/handover-grants", (config) => listGrants(config));
  registerMockRoute("GET", "/orders/:id/handover-grants", (config) =>
    listGrants(config, pathParams(config).id ?? ""),
  );
  registerMockRoute("POST", "/orders/:id/delivery-batches/:batchId/handover-grants", grant);
  registerMockRoute(
    "POST",
    "/orders/:id/delivery-batches/:batchId/handover-grants/revocation",
    revoke,
  );
}
