/**
 * Mock routes — lịch giao của đơn + dời cửa sổ giao, theo hợp đồng BE `DeliveryBatchController` /
 * `DeliveryBatchService` (docs 17 §4.5, §5.5, BR-28):
 *
 * - GET  /orders/:id/delivery-batches — `sales-order-delivery-batches:READ` (BE PR #317: Sales, Kế toán, quản trị VÀ quản lý kho release; nhân viên kho không có).
 *   Mỗi đợt: cửa sổ hợp đồng + cửa sổ hiệu lực, trạng thái hiển thị tính từ lô giao, cờ trễ, thùng theo SKU, lịch sử dời.
 * - POST /orders/:id/delivery-batches/:batchId/window-change — `sales-contracts:UPDATE` (chỉ Sale). Thứ tự kiểm như BE:
 *   quyền → body (bean validation) → 404 đơn → `requireWellFormed` → `check`: đơn đã huỷ / đóng 409 CONFLICT, đợt lạ 404
 *   DELIVERY_BATCH_NOT_FOUND, đợt đã có lô giao 409 DELIVERY_BATCH_WINDOW_LOCKED, bằng chứng không phải tin nhắn khách
 *   400, ngày quá khứ 400, sai thứ tự đợt 400.
 * - POST /orders/:id/delivery-batches/:batchId/window-change/evidence/uploads {fileName, contentType, sizeBytes, sha256}
 *   — `sales-contracts:UPDATE`; kiểm loại / cỡ như `FileCategory.DOCUMENT` (415 / 413 / 400); trả slot với url cùng origin
 *   `/__mock-storage/:uploadId`. PUT /__mock-storage/:uploadId đánh dấu tệp đã tới kho (mock-only). Gắn tệp chưa tới kho
 *   hoặc đã gắn → 400 / 409 như `StagedUploads#accept`.
 *
 * Lịch giao suy từ đơn (xem `mock-order-delivery-schedule.ts`). Chỉ dùng khi USE_MOCK=true.
 */

import { ORDER_DELIVERY_BATCH_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { toLocalIsoDate } from "@/lib/format/date";

import { registerMockRoute } from "./mock-adapter";
import {
  MOCK_CONSENT_MESSAGES,
  MOCK_DOCUMENT_MAX_BYTES,
  MOCK_DOCUMENT_TYPES,
  MOCK_STAFF_MESSAGE_ID,
  evidenceUploadById,
  saveEvidenceUpload,
  batchHasShipment,
  batchStateOf,
  batchesOf,
  recordWindowChange,
  windowChangesOf,
  windowInForce,
} from "./mock-order-delivery-schedule";
import { findWf02Order } from "./mock-contract-orders";
import { mockBatchPayment } from "./mock-handover-grants";
import {
  batchNeed,
  flowOfMockOrder,
  flowOfWf02,
  heldByBatch,
  heldOfBatchLine,
  mockReleaseReadiness,
} from "./mock-order-flow";
import { bodyOf, fail, isUuidText, ok, pathParams, text } from "./mock-route-utils";
import {
  RELEASED_STATUSES,
  backendStatus,
  findOrder,
  holdOf,
  shipmentsOf,
} from "./mock-routes-orders-store";
import { mockGrantsOf } from "./mock-user-grants";

import type { MockBatch } from "./mock-order-delivery-schedule";
import type { MockFlowOrder } from "./mock-order-flow";
import type { MockShipment } from "./mock-routes-orders-store";
import type { PermissionCode } from "@/lib/auth";
import type { Order } from "@/lib/mock-data";

const notFound = () => fail(404, "NOT_FOUND", "Resource not found");
const invalid = (field: string, message: string) =>
  fail(400, "VALIDATION_FAILED", "Invalid request data", [{ field, message }]);

/** Người dùng demo đang đăng nhập có mã quyền này không (cùng nguồn với `/identity/me/permissions`). */
export async function hasMockPermission(code: PermissionCode): Promise<boolean> {
  const { useAuthStore } = await import("@/lib/auth/auth-store");
  return mockGrantsOf(useAuthStore.getState().user?.userId ?? "").has(code);
}

const CLOSED_ORDER = ["CANCELLED", "CLOSED", "COMPLETED"] as const;
const isClosed = (order: Order) => CLOSED_ORDER.some((status) => status === backendStatus(order));

/** Đơn đã release cho kho (kể cả đang bị giữ từ bước đó) — đợt 1 mang `releasedAt`. */
function isReleased(order: Order): boolean {
  const status = backendStatus(order);
  const effective = status === "ON_HOLD" ? (holdOf(order)?.statusBeforeHold ?? null) : status;
  return effective !== null && RELEASED_STATUSES.includes(effective);
}

/** Trạng thái đơn mà hàng đã rời kho (mock-data không có lô giao cho các đơn này). */
const DELIVERED_LIKE = [
  "DELIVERED",
  "RETURN_REQUESTED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
  "COMPLETED",
];
const HANDED_OVER = ["SHIPPED", "DELIVERY_FAILED", "RETURNED", ...DELIVERED_LIKE];

/**
 * Lô giao của đơn: lô thật của phiên (đơn Partially Fulfilled seed một lô) hoặc — với đơn mock-data đã giao mà không có lô
 * — một lô giả phủ mọi dòng, để trạng thái đợt (Đang giao / Đã giao) và khoá dời cửa sổ khớp trạng thái đơn.
 */
function shipmentsFor(order: Order): readonly MockShipment[] {
  const real = shipmentsOf(order);
  const status = backendStatus(order);
  if (real.length > 0 || !HANDED_OVER.includes(status)) return real;
  return [
    {
      shipmentId: `${order.orderId}-SHIP-ALL`,
      status: DELIVERED_LIKE.includes(status)
        ? "DELIVERED"
        : status === "RETURNED"
          ? "RETURNED"
          : "HANDED_OVER",
      handedOverAt: order.shippedAt ?? order.placedAt,
      lines: order.lines.map((line) => ({ lineId: line.lineId, quantity: line.quantity })),
    },
  ];
}

const today = () => toLocalIsoDate(new Date().toISOString());

/** Trạng thái hiển thị của một đợt giao (BE `stateOf`) — route cho giao trước kiểm đợt đã rời đi / đã đóng. */
export function mockBatchState(order: Order, batch: MockBatch) {
  return batchStateOf(order, batch, shipmentsFor(order), isClosed(order));
}

/**
 * BE `DeliveryBatchService.Schedule` của một đơn. `withInstallments`: người xem có `payment-installments:READ` — khối
 * thanh toán của đợt kèm các đợt thanh toán đang chặn; không thì chỉ số phải thu.
 */
function scheduleOf(order: Order, withInstallments: boolean) {
  const shipments = shipmentsFor(order);
  // Thùng của dòng và thùng đã giữ ở kho Sale chọn — cùng nguồn với tình trạng giữ hàng / releaseReadiness (soát luồng L2)
  const flow = flowOfMockOrder(order, backendStatus(order));
  const cartonsOf = new Map(flow.lines.map((line) => [line.lineId, line.cartons]));
  const closed = isClosed(order);
  const batches = batchesOf(order).map((batch) => {
    const window = windowInForce(order.orderId, batch);
    const state = batchStateOf(order, batch, shipments, closed);
    const released = (batch.seq === 1 && isReleased(order)) || batchHasShipment(batch, shipments);
    return {
      batchId: batch.batchId,
      seq: batch.seq,
      contractWindowStart: batch.contractWindowStart,
      contractWindowEnd: batch.contractWindowEnd,
      windowStart: window.start,
      windowEnd: window.end,
      state,
      late: today() > window.end && state !== "CLOSED" && state !== "DELIVERED",
      ...(released ? { releasedAt: order.confirmedAt ?? order.placedAt } : {}),
      lines: order.lines
        .filter((line) => batch.lineIds.includes(line.lineId))
        .map((line) => {
          const cartons = cartonsOf.get(line.lineId) ?? 0;
          return {
            orderLineId: line.lineId,
            sku: line.skuId,
            cartons,
            heldCartons: released ? cartons : heldOfBatchLine(flow, batch.seq, line.lineId),
          };
        }),
      windowChanges: windowChangesOf(order.orderId)
        .filter((change) => change.batchId === batch.batchId)
        .map(({ batchId: _batchId, ...change }) => ({
          ...change,
          // BE `EvidenceMessage`: nội dung + giờ gửi của tin dùng làm bằng chứng (không chỉ id)
          ...(change.evidenceMessageId ? { evidenceMessage: evidenceMessageOf(change) } : {}),
        })),
      // §C6 BS1 + K5 (BE #646): tiền phải thu trước khi bàn giao đợt; null khi đơn không có đợt thanh toán
      payment: mockBatchPayment(order.orderId, batch.batchId, state, withInstallments),
    };
  });
  return {
    orderId: order.orderId,
    orderNumber: order.orderNumber,
    contractNumber: `HD-${order.orderNumber}`,
    batches,
    releaseReadiness: mockReleaseReadiness(flow),
  };
}

/** Lịch giao của đơn WF-02 từ dạng chung (`mock-order-flow`): đợt đã release / đủ hàng / còn chờ hàng. */
function wf02ScheduleOf(flow: MockFlowOrder) {
  const held = heldByBatch(flow);
  return {
    orderId: flow.orderId,
    orderNumber: flow.orderNumber,
    batches: flow.batches.map((batch) => {
      const released = batch.seq <= flow.released;
      return {
        batchId: batch.batchId,
        seq: batch.seq,
        contractWindowStart: batch.windowStart,
        contractWindowEnd: batch.windowEnd,
        windowStart: batch.windowStart,
        windowEnd: batch.windowEnd,
        state:
          released || (held.get(batch.seq) ?? 0) >= batchNeed(batch) ? "READY" : "AWAITING_STOCK",
        late: false,
        ...(released ? { releasedAt: new Date().toISOString() } : {}),
        lines: batch.lines.map((line) => ({
          orderLineId: line.lineId,
          sku: flow.lines.find((l) => l.lineId === line.lineId)?.sku ?? null,
          cartons: line.cartons,
          heldCartons: released ? line.cartons : heldOfBatchLine(flow, batch.seq, line.lineId),
        })),
        windowChanges: [],
      };
    }),
    releaseReadiness: mockReleaseReadiness(flow),
  };
}

const MINUTE_MS = 60_000;

/** Tin nhắn mà một lần dời trích làm bằng chứng, như BE đọc ra: nội dung có sẵn trong mock, hoặc chỉ giờ khi mã lạ. */
function evidenceMessageOf(change: { evidenceMessageId: string | null; changedAt: string }) {
  const known = MOCK_CONSENT_MESSAGES.find((m) => m.messageId === change.evidenceMessageId);
  return known
    ? {
        kind: known.kind,
        text: known.text,
        sentAt: new Date(Date.now() - known.minutesAgo * MINUTE_MS).toISOString(),
        deleted: false,
      }
    : { kind: "TEXT", text: null, sentAt: change.changedAt, deleted: false };
}

/** BR-28 "giữ thứ tự": ngày bắt đầu hiệu lực không giảm theo `seq`, khi đợt `batch` bắt đầu `start`. */
function breaksOrder(order: Order, batch: MockBatch, start: string): boolean {
  let before: string | null = null;
  for (const b of batchesOf(order)) {
    const at = b.batchId === batch.batchId ? start : windowInForce(order.orderId, b).start;
    if (before !== null && at < before) return true;
    before = at;
  }
  return false;
}

export function registerOrderScheduleMockRoutes(): void {
  registerMockRoute("GET", "/orders/:id/delivery-batches", async (config) => {
    if (!(await hasMockPermission(ORDER_DELIVERY_BATCH_PERMISSIONS.read)))
      return fail(403, "FORBIDDEN", "Access denied");
    const order = await findOrder(pathParams(config).id ?? "");
    if (order)
      return ok(scheduleOf(order, await hasMockPermission(PAYMENT_INSTALLMENT_PERMISSIONS.read)));
    // Đơn WF-02 (báo giá → hợp đồng): lịch giao của hợp đồng, thùng đã giữ ở kho Sale chọn (soát luồng L2/L9)
    const wf02 = findWf02Order(pathParams(config).id ?? "");
    return wf02 ? ok(wf02ScheduleOf(flowOfWf02(wf02))) : notFound();
  });

  registerEvidenceUploadRoutes();

  // BE `DeliveryBatchController#consentMessages`: `sales-contracts:UPDATE`, đơn / đợt phải có (404), mới nhất trước
  registerMockRoute(
    "GET",
    "/orders/:id/delivery-batches/:batchId/window-change/evidence/messages",
    async (config) => {
      if (!(await hasMockPermission(SALES_CONTRACT_PERMISSIONS.update)))
        return fail(403, "FORBIDDEN", "Access denied");
      const { id = "", batchId = "" } = pathParams(config);
      const order = await findOrder(id);
      if (!order) return notFound();
      if (!batchesOf(order).some((b) => b.batchId === batchId))
        return fail(404, "DELIVERY_BATCH_NOT_FOUND", "Delivery batch not found on this order");
      return ok(
        MOCK_CONSENT_MESSAGES.map(({ minutesAgo, ...message }) => ({
          ...message,
          sentAt: new Date(Date.now() - minutesAgo * MINUTE_MS).toISOString(),
        })),
      );
    },
  );

  registerMockRoute(
    "POST",
    "/orders/:id/delivery-batches/:batchId/window-change",
    async (config) => {
      // BE: `@RequiresPermission(sales-contracts:UPDATE)` chạy trước mọi kiểm tra khác
      if (!(await hasMockPermission(SALES_CONTRACT_PERMISSIONS.update)))
        return fail(403, "FORBIDDEN", "Access denied");
      const { id = "", batchId = "" } = pathParams(config);
      const body = bodyOf(config);
      const windowStart = text(body.windowStart);
      const windowEnd = text(body.windowEnd);
      const reasonCode = text(body.reasonCode);
      const note = text(body.note);
      const messageId = text(body.evidenceMessageId);
      const uploadId = text(body.evidenceUploadId);
      const upload = uploadId ? evidenceUploadById(uploadId) : undefined;
      // WindowChangeRequest: @NotNull windowStart / windowEnd / reasonCode, @NotBlank @Size(1000) note
      if (!windowStart) return invalid("windowStart", "windowStart is required");
      if (!windowEnd) return invalid("windowEnd", "windowEnd is required");
      if (!reasonCode) return invalid("reasonCode", "reasonCode is required");
      if (!note) return invalid("note", "note is required");
      if (note.length > 1000) return invalid("note", "note is at most 1000 characters");
      if (!["CUSTOMER_REQUEST", "SELLER_DELAY"].includes(reasonCode))
        return fail(400, "MALFORMED_REQUEST", "The request body could not be read");
      const order = await findOrder(id);
      if (!order) return notFound();

      // `requireWellFormed`: thứ tự hai đầu, đúng MỘT bằng chứng
      if (windowStart > windowEnd)
        return invalid("windowEnd", "The window starts no later than it ends");
      if (!messageId === !uploadId)
        return invalid("evidence", "The consent is either an uploaded file or a chat message");
      // `check`
      if (isClosed(order))
        return fail(
          409,
          "CONFLICT",
          `Order ${order.orderNumber} is closed: schedule no longer moves`,
        );
      const batch = batchesOf(order).find((b) => b.batchId === batchId);
      if (!batch)
        return fail(404, "DELIVERY_BATCH_NOT_FOUND", "Delivery batch not found on this order");
      if (batchHasShipment(batch, shipmentsFor(order)))
        return fail(
          409,
          "DELIVERY_BATCH_WINDOW_LOCKED",
          "Goods of this delivery batch were handed over; its window no longer moves",
        );
      if (messageId && (!isUuidText(messageId) || messageId === MOCK_STAFF_MESSAGE_ID))
        return invalid("evidenceMessageId", "The consent is a chat message the customer sent");
      if (uploadId) {
        // `StagedUploads#accept`: phiên của người gọi, đã tới kho, chưa gắn
        if (!upload || upload.orderId !== order.orderId || upload.batchId !== batch.batchId)
          return fail(404, "NOT_FOUND", "No such upload");
        if (upload.attached) return fail(409, "CONFLICT", "Upload already attached");
        if (!upload.received) return invalid("evidenceUploadId", "The file was never uploaded");
      }
      if (windowStart < today())
        return invalid("windowStart", "The new window does not start in the past");
      if (breaksOrder(order, batch, windowStart))
        return invalid("windowStart", "Batch would start before the batch before it");

      if (upload) saveEvidenceUpload(uploadId, { ...upload, attached: true });
      const before = windowInForce(order.orderId, batch);
      const { useAuthStore } = await import("@/lib/auth/auth-store");
      recordWindowChange(order.orderId, {
        id: crypto.randomUUID(),
        batchId: batch.batchId,
        oldStart: before.start,
        oldEnd: before.end,
        newStart: windowStart,
        newEnd: windowEnd,
        reason: reasonCode,
        note,
        evidenceMessageId: messageId || null,
        evidenceFileName: upload?.fileName ?? null,
        changedBy: useAuthStore.getState().user?.userId ?? "",
        changedByName:
          useAuthStore.getState().user?.fullName ?? useAuthStore.getState().user?.username ?? null,
        changedAt: new Date().toISOString(),
      });
      return ok(scheduleOf(order, await hasMockPermission(PAYMENT_INSTALLMENT_PERMISSIONS.read)));
    },
  );
}

/** Bước 1-2 của tải tệp bằng chứng (BE `DeliveryBatchService#beginEvidenceUpload` + kho đối tượng). */
function registerEvidenceUploadRoutes(): void {
  registerMockRoute(
    "POST",
    "/orders/:id/delivery-batches/:batchId/window-change/evidence/uploads",
    async (config) => {
      if (!(await hasMockPermission(SALES_CONTRACT_PERMISSIONS.update)))
        return fail(403, "FORBIDDEN", "Access denied");
      const { id = "", batchId = "" } = pathParams(config);
      const body = bodyOf(config);
      const fileName = text(body.fileName);
      const contentType = text(body.contentType);
      const sizeBytes = typeof body.sizeBytes === "number" ? body.sizeBytes : 0;
      // UploadSlotRequest: @NotBlank fileName ≤ 255, @NotBlank contentType, @Positive sizeBytes, sha256 hex thường 64
      if (!fileName || fileName.length > 255) return invalid("fileName", "fileName is required");
      if (!contentType) return invalid("contentType", "contentType is required");
      if (!(sizeBytes > 0)) return invalid("sizeBytes", "sizeBytes must be positive");
      if (!/^[0-9a-f]{64}$/.test(text(body.sha256)))
        return invalid("sha256", "must be a lower-case hex SHA-256");
      const order = await findOrder(id);
      if (!order) return notFound();
      if (!batchesOf(order).some((b) => b.batchId === batchId))
        return fail(404, "DELIVERY_BATCH_NOT_FOUND", "Delivery batch not found on this order");
      // `ContentTypePolicy.check(DOCUMENT, …)`
      if (!MOCK_DOCUMENT_TYPES.includes(contentType))
        return fail(415, "UNSUPPORTED_MEDIA_TYPE", "This file type is not accepted");
      if (sizeBytes > MOCK_DOCUMENT_MAX_BYTES)
        return fail(413, "PAYLOAD_TOO_LARGE", "The uploaded file is too large");
      const uploadId = crypto.randomUUID();
      saveEvidenceUpload(uploadId, {
        orderId: order.orderId,
        batchId,
        fileName,
        sizeBytes,
        received: false,
        attached: false,
      });
      return ok(
        {
          uploadId,
          method: "PUT",
          url: `/__mock-storage/${uploadId}`,
          headers: { "Content-Type": contentType },
          expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
        },
        201,
      );
    },
  );

  // Kho đối tượng: nhận byte đúng khai báo rồi đánh dấu đã tới (không có xác thực — URL ký sẵn)
  registerMockRoute("PUT", "/__mock-storage/:uploadId", async (config) => {
    const uploadId = pathParams(config).uploadId ?? "";
    const upload = evidenceUploadById(uploadId);
    if (!upload) return fail(403, "SIGNATURE_MISMATCH", "Request signature does not match");
    saveEvidenceUpload(uploadId, { ...upload, received: true });
    return { status: 200, data: null, headers: {} };
  });
}
