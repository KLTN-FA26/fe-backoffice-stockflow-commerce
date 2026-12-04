import { PAGE_SIZE } from "@/constants";

import { api } from "@/lib/api/client";
import { idempotencyRequestConfig } from "@/lib/api/idempotency";

import { toOrder } from "./order-mapper";
import { isValidOrderCustomerId, orderDtoSchema, orderPageDtoSchema } from "./schemas";
import { toBackendOrderStatuses } from "./status-map";

import type {
  AdminCancelOrderInput,
  DeliveryFailureValues,
  HoldOrderValues,
  Order,
  OrderStatus,
  RemainderClosureValues,
  ResolveOrderHoldValues,
} from "./types";
import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
export { toOrder } from "./order-mapper";

export const ORDERS_PATH = "/orders";

export function orderPath(id: string, suffix = ""): string {
  return `${ORDERS_PATH}/${encodeURIComponent(id)}${suffix}`;
}

/* ── List ────────────────────────────────────────────────────────────── */

/**
 * Đúng các tham số BE `OrderController#list` nhận: page, size, search, status (lặp), customerId
 * (UUID), placedFrom, placedTo, sort. KHÔNG có `paymentTerm` — BE chưa hỗ trợ lọc theo phương
 * thức thanh toán (field vẫn có trên `OrderResponse`, chỉ không lọc được).
 */
export interface ListOrderParams extends ListQueryParams {
  /** Trang đánh số từ 0 (BE PageResponse). */
  page?: number;
  size?: number;
  search?: string;
  status?: OrderStatus[];
  /** UUID khách — giá trị không phải UUID bị bỏ, không gửi (BE trả 400 cả trang). */
  customerId?: string;
  /** `yyyy-MM-dd`, cả hai đầu tính, múi giờ Asia/Ho_Chi_Minh (BE OrderServiceImpl). */
  placedFrom?: string;
  placedTo?: string;
  /** D50: chỉ đơn có phí do công ty chịu (`COMPANY`) hoặc khách chịu (`CUSTOMER`). */
  feeBearer?: "COMPANY" | "CUSTOMER";
  /** BE-API (hàng việc Sale): chỉ đơn của khách người gọi phụ trách / đang lo thay hôm nay. */
  responsibleToMe?: boolean;
  /** BE-API: chỉ đơn Đã xác nhận theo hợp đồng mà Sale chưa chọn kho xuất. */
  awaitingShippingWarehouse?: boolean;
  /** `field,asc|desc`. */
  sort?: string;
}

/**
 * Dựng query theo danh sách trắng ở trên — tham số lạ lọt vào lúc chạy (state cũ, link cũ có
 * `paymentTerm`) không bao giờ được gửi.
 */
export function buildOrderListQuery(params: ListOrderParams): URLSearchParams {
  const { page = 0, size = PAGE_SIZE.md, search, status, sort } = params;
  // Chỉ gửi param có giá trị (không `search=` rỗng); mảng status phát key lặp
  // `status=A&status=B` — serializer mặc định của axios sẽ ra `status[]=`.
  const query = new URLSearchParams({ page: String(Math.max(0, page)), size: String(size) });
  if (search?.trim()) query.set("search", search.trim());
  for (const value of toBackendOrderStatuses(status ?? [])) query.append("status", value);
  const customerId = params.customerId?.trim();
  if (customerId && isValidOrderCustomerId(customerId)) query.set("customerId", customerId);
  if (params.placedFrom) query.set("placedFrom", params.placedFrom);
  if (params.placedTo) query.set("placedTo", params.placedTo);
  if (params.feeBearer) query.set("feeBearer", params.feeBearer);
  if (params.responsibleToMe) query.set("responsibleToMe", "true");
  if (params.awaitingShippingWarehouse) query.set("awaitingShippingWarehouse", "true");
  if (sort?.trim()) query.set("sort", sort.trim());
  return query;
}

export async function listOrders(
  params: ListOrderParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<Order>> {
  const { data } = await api.get<unknown>(ORDERS_PATH, {
    params: buildOrderListQuery(params),
    signal,
  });
  const parsed = orderPageDtoSchema.parse(data);
  return { ...parsed, items: parsed.items.map(toOrder) };
}

/* ── Detail ──────────────────────────────────────────────────────────── */

export async function getOrder(id: string, signal?: AbortSignal): Promise<Order> {
  const { data } = await api.get<unknown>(orderPath(id), { signal });
  return toOrder(orderDtoSchema.parse(data));
}

// Lịch sử đơn (`GET /orders/{id}/history`): `history-api.ts`.

/* ── Admin cancel ────────────────────────────────────────────────────── */
// POST /orders/{orderId}/admin-cancellation — BE `sales-order-cancellations:UPDATE` scope ALL.
// Flow riêng, KHÔNG chung với self-cancel của khách (POST .../cancellation, scope OWN).

/** Biến của thao tác ghi đơn: id + input + `Idempotency-Key` (header, không vào body). */
export type OrderMutationVars<T> = T & { id: string; idempotencyKey?: string };

/** POST một thao tác ghi đơn: key chỉ ở header, response là `OrderResponse` → model FE. */
async function postOrderAction(
  id: string,
  suffix: string,
  body: object,
  idempotencyKey: string | undefined,
): Promise<Order> {
  const { data } = await api.post<unknown>(
    orderPath(id, suffix),
    body,
    idempotencyRequestConfig(idempotencyKey),
  );
  return toOrder(orderDtoSchema.parse(data));
}

/**
 * Body đúng `AdminCancelOrderRequest` (reasonCode, note?, retainedPercent?, agreedFee?, feeBearer? — bắt buộc khi có phí, D50) — `id` và
 * `idempotencyKey` không vào body; trả `OrderResponse` đã huỷ.
 */
export function adminCancelOrder(input: OrderMutationVars<AdminCancelOrderInput>): Promise<Order> {
  const { id, idempotencyKey, ...body } = input;
  return postOrderAction(id, "/admin-cancellation", body, idempotencyKey);
}

/* ── Hold / resolve / delivery-failure / remainder-closure ───────────── */
// BE PR #133 — `OrderReleaseController` / `OrderController`, mỗi endpoint trả `OrderResponse`.
// Body bỏ `note` khi trống (BE `@Size`, null hợp lệ trừ OTHER / gỡ giữ).
// - POST /orders/{id}/hold              {reasonCode, note?}   — sales-order-holds:UPDATE
// - POST /orders/{id}/hold/resolution   {note}                — sales-order-holds:UPDATE
// - POST /orders/{id}/delivery-failure  {reasonCode, note?}   — fulfillment-delivery-outcomes:APPROVE
// - POST /orders/{id}/remainder-closure {reasonCode, note?, agreedFee?{amount, reason, detail}, feeBearer?}
//                                                             — sales-order-cancellations:UPDATE
//   `feeBearer` (CUSTOMER | COMPANY, D46/D50) đi kèm `agreedFee` và chỉ khi có `agreedFee`.

export type HoldOrderInput = OrderMutationVars<HoldOrderValues>;

export type ResolveOrderHoldInput = OrderMutationVars<ResolveOrderHoldValues>;

export type DeliveryFailureInput = OrderMutationVars<DeliveryFailureValues>;

export type RemainderClosureInput = OrderMutationVars<RemainderClosureValues>;

function reasonBody({ reasonCode, note }: { reasonCode: string; note: string }) {
  return note ? { reasonCode, note } : { reasonCode };
}

export function holdOrder(input: HoldOrderInput): Promise<Order> {
  return postOrderAction(input.id, "/hold", reasonBody(input), input.idempotencyKey);
}

export function resolveOrderHold(input: ResolveOrderHoldInput): Promise<Order> {
  return postOrderAction(input.id, "/hold/resolution", { note: input.note }, input.idempotencyKey);
}

export function recordDeliveryFailure(input: DeliveryFailureInput): Promise<Order> {
  return postOrderAction(input.id, "/delivery-failure", reasonBody(input), input.idempotencyKey);
}

/**
 * `agreedFee` (BE PR #150) chỉ gửi khi có: số tiền khách thoả thuận cho phần hàng in đã in. BE trả `Order`
 * — không mang số hoàn / giữ / còn nợ của lần đóng này (chúng nằm trong sự kiện `OrderRemainderClosed`),
 * chỉ `amountDue` / `effectiveTotal` mới, nên màn chi tiết tải lại đơn thay vì đọc phản hồi.
 */
export function closeOrderRemainder(input: RemainderClosureInput): Promise<Order> {
  const body = {
    ...reasonBody(input),
    ...(input.agreedFee ? { agreedFee: input.agreedFee } : {}),
    ...(input.agreedFee && input.feeBearer ? { feeBearer: input.feeBearer } : {}),
  };
  return postOrderAction(input.id, "/remainder-closure", body, input.idempotencyKey);
}
