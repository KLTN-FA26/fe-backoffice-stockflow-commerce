/**
 * Mock routes — Điều phối sản xuất bàn giao thùng đã in cho kho (BE `GoodsReceiptController`, `production-handovers:CREATE`).
 * Chỉ dùng khi USE_MOCK=true.
 *
 *   POST /goods-receipts/production/handovers       số thùng từng dòng → phiếu DRAFT chưa đếm
 *   POST /goods-receipts/{id}/handover-withdrawal   rút lại khi kho chưa đếm dòng nào
 *
 * Trả đúng hợp đồng BE: mã lỗi, HTTP status, `fieldErrors` theo `lines[i]…`. Message lỗi tiếng Anh như BE.
 */

import { registerMockRoute } from "./mock-adapter";
import {
  committedCartonsOf,
  invalidReceiptTransition,
  loadReceipt,
  receiptNotFound,
  saveReceipt,
} from "./mock-routes-goods-receipts-store";
import { findMockProductionOrder } from "./mock-routes-orders-actions";
import { readBody } from "./mock-routes-orders-store";
import {
  draftProductionReceipt,
  notReceivable,
  receivable,
} from "./mock-routes-production-receipts";
import { beError, isRecord, readString } from "./mock-routes-purchase-orders-store";

import type { MockHandoverLine } from "./mock-routes-goods-receipts-store";
import type { MockProductionOrder } from "./mock-routes-orders-actions";
import type { MockFieldError } from "./mock-routes-purchase-orders-store";

const PATH = "/goods-receipts";

type FieldError = MockFieldError & { code: string };

/** Như BE `GoodsReceiptServiceImpl#handOver`: dòng của đơn, mỗi dòng một lần, ít nhất 1 thùng, không quá số còn lại. */
function readHandover(order: MockProductionOrder, raw: unknown) {
  const errors: FieldError[] = [];
  const lines: MockHandoverLine[] = [];
  (Array.isArray(raw) ? raw : []).forEach((item: unknown, i) => {
    const add = (field: string, code: string, message: string) =>
      errors.push({ field: `lines[${i}].${field}`, code, message });
    const input = isRecord(item) ? item : {};
    const cartons = Number(input.cartons);
    const line = order.lines.find((l) => l.id === readString(input.productionOrderLineId));
    if (!line)
      return add(
        "productionOrderLineId",
        "RECEIPT_LINE_NOT_ON_PRODUCTION_ORDER",
        `Not a line of production order ${order.code}`,
      );
    if (!(cartons >= 1)) add("cartons", "VALIDATION_FAILED", "At least 1 carton is handed over");
    if (lines.some((l) => l.productionOrderLineId === line.id))
      add("productionOrderLineId", "DUPLICATE_RECEIPT_LINE", `${line.sku} is already handed over`);
    const left = Math.max(line.cartons - committedCartonsOf(line.id), 0);
    if (cartons > left)
      add(
        "cartons",
        "HANDOVER_EXCEEDS_PRODUCTION_ORDER",
        `${line.sku} of ${order.code} orders ${line.cartons} carton(s) and ${left} are left to hand over, not ${cartons}`,
      );
    lines.push({ productionOrderLineId: line.id, sku: line.sku, handedOverCartons: cartons });
  });
  return { errors, lines };
}

export function registerProductionHandoverMockRoutes(): void {
  registerMockRoute("POST", `${PATH}/production/handovers`, async (config) => {
    const body = readBody(config);
    const id = readString(body.productionOrderId);
    const order = await findMockProductionOrder(id);
    if (!order) return beError(404, "PRODUCTION_ORDER_NOT_FOUND", `No production order ${id}`);
    if (!receivable(order)) return notReceivable(order);
    const { errors, lines } = readHandover(order, body.lines);
    const [first] = errors;
    if (first)
      return beError(
        first.code === "VALIDATION_FAILED" ? 400 : 409,
        first.code,
        `Receipt line ${Number(/\d+/.exec(first.field)?.[0]) + 1}: ${first.message}`,
        errors,
      );
    if (lines.length === 0)
      return beError(400, "VALIDATION_FAILED", "At least one line is handed over");
    return saveReceipt({
      ...draftProductionReceipt(order),
      note: readString(body.note) || null,
      handover: lines,
    });
  });

  registerMockRoute("POST", `${PATH}/:id/handover-withdrawal`, async (config) => {
    const { id, receipt } = await loadReceipt(config);
    if (!receipt?.handover?.length) return receiptNotFound(id);
    if (receipt.status !== "DRAFT")
      return invalidReceiptTransition(
        `Cannot withdraw the handover of receipt ${receipt.number}: it is ${receipt.status}`,
      );
    if (receipt.lines.length > 0)
      return beError(
        409,
        "HANDOVER_COUNTING_STARTED",
        `The warehouse has counted on receipt ${receipt.number}: it cancels the receipt itself`,
      );
    return saveReceipt({ ...receipt, status: "CANCELLED" });
  });
}
