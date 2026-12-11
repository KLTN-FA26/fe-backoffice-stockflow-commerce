/**
 * Shipping — đọc và diễn giải việc BE chặn bàn giao một xe (docs 09 §4.2 bước 8, BR-04, BR-18: tất cả hoặc không).
 *
 * - `409 LOAD_HANDOVER_BLOCKED` kèm `details.orders[]`: từng đơn không được phép đi, mọi mã lý do (`reasonCodes[]`, `reasonCode` = lý do đầu) (`ORDER_BALANCE_NOT_PAID`,
 *   `ORDER_INVALID_TRANSITION`…), số tiền đợt còn thiếu và đợt giao. Ngày bắt đầu cửa sổ giao không phải điều kiện bàn giao
 *   (quyết định 02/12/2026 tối): không chặn, không cảnh báo.
 * - `HandoverWarning` trong câu trả lời của "bắt đầu xếp" cùng hình dạng — cảnh báo sớm, chưa chặn.
 * - Lý do của cả xe (hợp đồng P2, BR-23): `LOAD_NOT_ASSIGNED` (chưa phân xe & tài xế), `LOAD_DRIVER_NOT_ELIGIBLE` (tài xế không còn
 *   hợp lệ) — câu riêng nếu BE nêu trong `reasonCode` của một đơn.
 * `details` là dữ liệu mạng nên parse bằng zod; sai hình thì coi như không có danh sách (không vỡ luồng lỗi).
 */

import { z } from "zod";

import { SHIPPING_ERROR_MESSAGES, UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { formatMoney } from "@/lib/format/money";

import { handoverWarningSchema } from "./ftl-schemas";

import type { HandoverWarning } from "./types";

const B = UI_LABELS.shipping.waybill.blocked;
const detailsSchema = z.object({ orders: z.array(handoverWarningSchema) });

/** Các đơn chặn bàn giao khi lỗi là `LOAD_HANDOVER_BLOCKED`; `undefined` với lỗi khác hoặc `details` sai hình. */
export function handoverBlockedOrders(error: unknown): readonly HandoverWarning[] | undefined {
  if (!(error instanceof ApiError) || error.code !== "LOAD_HANDOVER_BLOCKED") return undefined;
  const parsed = detailsSchema.safeParse(error.details);
  return parsed.success ? parsed.data.orders : undefined;
}

/** Số tiền còn thiếu của một đơn (null khi lý do không phải chưa thu tiền hoặc BE không gửi tiền tệ). */
function dueText(order: HandoverWarning): string | null {
  if (!order.amountDue || order.amountDue <= 0) return null;
  return order.currency ? formatMoney(order.amountDue, order.currency) : String(order.amountDue);
}

/**
 * Mọi lý do một đơn chưa được phép đi, mỗi lý do một câu (BE gửi `reasonCodes`). BE cũ / cảnh báo "bắt đầu xếp" chỉ có `reasonCode` → một câu.
 */
export function handoverBlockReasons(order: HandoverWarning): string[] {
  return handoverReasonCodes(order).map((reasonCode) =>
    handoverBlockReason({ ...order, reasonCode }),
  );
}

/** Các mã lý do (không trùng) của một đơn: `reasonCodes` nếu BE gửi, không thì `reasonCode`. */
export function handoverReasonCodes(order: HandoverWarning): HandoverWarning["reasonCode"][] {
  const codes = order.reasonCodes?.length ? order.reasonCodes : [order.reasonCode];
  return [...new Set(codes)];
}

/** Câu tiếng Việt cho lý do một đơn chưa được phép đi — theo `reasonCode` của BE, kèm số tiền / đợt giao. */
export function handoverBlockReason(order: HandoverWarning): string {
  const seq = order.deliveryBatchSeq;
  switch (order.reasonCode) {
    case "ORDER_BALANCE_NOT_PAID": {
      const due = dueText(order);
      if (!due) return SHIPPING_ERROR_MESSAGES.ORDER_BALANCE_NOT_PAID;
      return seq != null ? B.unpaidBatch(due, seq) : B.unpaid(due);
    }
    case "ORDER_INVALID_TRANSITION":
      return B.onHold;
    case "ORDER_CANCELLED":
      return B.cancelled;
    // Hợp đồng P2 (BR-23): lý do của cả xe, không phải của đơn
    case "LOAD_NOT_ASSIGNED":
      return B.notAssigned;
    case "LOAD_DRIVER_NOT_ELIGIBLE":
      return B.driverNotEligible;
    default:
      return B.other;
  }
}
