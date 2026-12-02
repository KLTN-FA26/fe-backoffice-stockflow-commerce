/**
 * Order — API layer, khớp BE `OrderController` (develop).
 *
 * Base URL của env đã gồm `/api/v1` → path không ghi `v1`. Envelope `{success, data}`
 * đã được interceptor ở `lib/api/client.ts` bóc. Parse tại biên (api-conventions §3.2):
 * zod validate một lần ở đây rồi map DTO BE → model FE; component chỉ thấy `Order`.
 * Credit hold / lệnh sản xuất: `action-api.ts`. Release + hình thức giao (PR #74): `delivery-mode-api.ts`.
 * Lịch sử: `history-api.ts`. Giao một phần: `partial-shipment-api.ts`.
 */

import { PAGE_SIZE } from "@/constants";
import { api } from "@/lib/api/client";
import { idempotencyRequestConfig } from "@/lib/api/idempotency";

import { addressLineText } from "./address-change-rules";
import { isValidOrderCustomerId, orderDtoSchema, orderPageDtoSchema } from "./schemas";
import { mapBackendOrderStatus, toBackendOrderStatuses } from "./status-map";

import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type {
  AdminCancelOrderInput,
  DeliveryFailureValues,
  HoldOrderValues,
  Order,
  OrderDto,
  OrderStatus,
  RemainderClosureValues,
  ResolveOrderHoldValues,
} from "./types";

export const ORDERS_PATH = "/orders";

export function orderPath(id: string, suffix = ""): string {
  return `${ORDERS_PATH}/${encodeURIComponent(id)}${suffix}`;
}

/** DTO BE → model FE. Pure — export để test. */
export function toOrder(dto: OrderDto): Order {
  const address = dto.shippingAddress ?? null;
  const addressText = address
    ? addressLineText([address.line1, address.line2, address.wardName, address.provinceName])
    : "";
  const cancellation = dto.cancellation ?? null;
  return {
    orderId: dto.orderId,
    orderNumber: dto.orderNumber,
    customerId: dto.customerId ?? null,
    customerName: dto.customerName ?? null,
    customerCode: dto.customerCode ?? null,
    sourceQuoteId: dto.sourceQuoteId ?? null,
    sourceQuoteNumber: dto.sourceQuoteNumber ?? null,
    status: mapBackendOrderStatus(dto.status),
    totalAmount: dto.totalAmount ?? null,
    currency: dto.currency,
    placedAt: dto.placedAt,
    recipientName: address?.recipientName ?? dto.contactName ?? "",
    recipientPhone: address?.phone ?? dto.contactPhone ?? "",
    contactEmail: dto.contactEmail ?? null,
    shippingAddressText: addressText || null,
    lines: dto.lines.map((line) => ({
      lineId: line.lineId,
      sku: line.sku,
      quantity: line.quantity,
      unitPrice: line.unitPrice ?? null,
      lineTotal: line.lineTotal ?? null,
      // BE OrderLine#isMadeToOrder: dòng in ⇔ có design snapshot (docs 14 BR-02)
      isCustom: line.designSnapshotId != null,
      designSnapshotId: line.designSnapshotId ?? null,
      reservationIds: line.reservationIds,
      shippedQuantity: line.shippedQuantity ?? null,
      deliveredQuantity: line.deliveredQuantity ?? null,
      cancelledQuantity: line.cancelledQuantity ?? null,
      cartons: line.cartons ?? null,
      unitsPerCarton: line.unitsPerCarton ?? null,
      designName: line.designName ?? null,
      cartonPrice: line.cartonPrice ?? null,
    })),
    holdReason: dto.holdReason ?? null,
    holdReasonPublic: dto.holdReasonPublic ?? null,
    statusBeforeHold: dto.statusBeforeHold ? mapBackendOrderStatus(dto.statusBeforeHold) : null,
    holdNote: dto.holdNote ?? null,
    packedAt: dto.packedAt ?? null,
    firstLabeledAt: dto.firstLabeledAt ?? null,
    loadingStarted: dto.loadingStarted ?? false,
    shippedAt: dto.shippedAt ?? null,
    deliveredAt: dto.deliveredAt ?? null,
    deliveryFailureReason: dto.deliveryFailureReason ?? null,
    completedAt: dto.completedAt ?? null,
    closedAt: dto.closedAt ?? null,
    refundedAt: dto.refundedAt ?? null,
    settlementReadiness: dto.settlementReadiness ?? null,
    version: dto.version ?? null,
    effectiveTotal: dto.effectiveTotal ?? null,
    amountDueBeforeHandover: dto.amountDueBeforeHandover ?? null,
    netAmount: dto.netAmount ?? null,
    taxAmount: dto.taxAmount ?? null,
    fees: (dto.fees ?? []).map((fee) => ({
      kind: fee.kind,
      sku: fee.sku ?? null,
      amount: fee.amount,
      taxRate: fee.taxRate ?? null,
      taxAmount: fee.taxAmount ?? null,
    })),
    shipments: (dto.shipments ?? []).map((shipment) => ({
      shipmentId: shipment.shipmentId,
      status: shipment.status,
      handedOverAt: shipment.handedOverAt ?? null,
      outcomeAt: shipment.outcomeAt ?? null,
      failureReason: shipment.failureReason ?? null,
      lines: shipment.lines ?? [],
      lostClosable: shipment.lostClosable ?? null,
    })),
    paymentTerm: dto.paymentTerm ?? null,
    creditTermDays: dto.creditTermDays ?? null,
    balancePolicy: dto.balancePolicy ?? null,
    warehouseId: dto.warehouseId ?? null,
    warehouseCode: dto.warehouseCode ?? null,
    warehouseName: dto.warehouseName ?? null,
    shippingWarehouseId: dto.shippingWarehouseId ?? null,
    shippingWarehouseCode: dto.shippingWarehouseCode ?? null,
    shippingWarehouseName: dto.shippingWarehouseName ?? null,
    releaseReadiness: dto.releaseReadiness ?? null,
    // Giữ `undefined` (BE chưa có field) khác `null` (đơn chưa có đợt): danh sách dựa vào đó để ẩn cột Thanh toán.
    paidAmount: dto.paidAmount,
    outstandingAmount: dto.outstandingAmount,
    overdueAmount: dto.overdueAmount,
    feeBorneByCompany: dto.feeBorneByCompany ?? false,
    releasedAt: dto.releasedAt ?? null,
    cancellation: cancellation
      ? {
          reasonCode: cancellation.reasonCode ?? null,
          reason: cancellation.reason ?? null,
          retainedAmount: cancellation.retainedAmount ?? null,
          feeReason: cancellation.feeReason ?? null,
          feeDetail: cancellation.feeDetail ?? null,
          feeAmount: cancellation.feeAmount ?? null,
          feeBearer: cancellation.feeBearer ?? null,
        }
      : null,
    allowPartialShipment: dto.allowPartialShipment ?? null,
    printLinesReady: dto.printLinesReady ?? null,
    deliveryMode: dto.deliveryMode ?? null,
    deliveryModeLocked: dto.deliveryModeLocked ?? null,
    depositRequired: dto.depositRequired ?? null,
    depositReceivedAt: dto.depositReceivedAt ?? null,
    printLineCount: dto.lines.filter((line) => line.designSnapshotId).length,
  };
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
