/**
 * Việc kế tiếp của ca giao thất bại (WF05) — nút trên toast sau quyết định của Sale, theo docs 17 §4.15:
 * - **Chấm dứt** (bước 64): phần chưa giao bị đóng, phí huỷ trừ vào tiền đã trả, thừa thì hoàn (§4.15 bước 64, docs 15
 *   §4.6 bước 19a) → "Tiến độ hoàn tiền" của đơn đó.
 * - **Giao lại** (bước 65): "Quản lý kho release chuyến chở hàng hoàn (BR-03, BR-29)" → danh sách đợt chờ xuất kho, nổi đợt
 *   của đơn.
 * Chỉ khi người dùng vào được trang đích (UI-only — BE kiểm lại từng lệnh); không thì toast thường.
 */

import {
  ADMIN_ROUTES,
  ORDER_PERMISSIONS,
  PAYMENT_REFUND_PERMISSIONS,
  ROW_HIGHLIGHT_PARAM,
  TOAST_MESSAGES,
} from "@/constants";
import { PAYMENT_ROUTES } from "@/constants/payment";

import type { PermissionCode } from "@/lib/auth";
import type { ToastActionSpec } from "@/components/shared/Toast";
import type { DeliveryFailureCase } from "./delivery-failure-schemas";

const highlighted = (path: string, id: string) =>
  `${path}?${ROW_HIGHLIGHT_PARAM}=${encodeURIComponent(id)}`;

/**
 * Nút "Tiến độ hoàn tiền →" sau khi Sale **chấm dứt** phần chưa giao (có căn cứ — `hasBasis`; "Đóng bản ghi" của bản ghi
 * lạc không căn cứ, không phí, không tiền → toast thường). Dòng nổi là đơn (khoá dòng của danh sách hoàn tiền).
 */
export function terminationAction(
  cases: readonly Pick<DeliveryFailureCase, "orderId">[],
  hasBasis: boolean,
  can: (code: PermissionCode) => boolean,
): ToastActionSpec | undefined {
  const orderId = cases[0]?.orderId;
  if (!hasBasis || !orderId || !can(PAYMENT_REFUND_PERMISSIONS.viewPage)) return undefined;
  return {
    label: TOAST_MESSAGES.nextStep.openRefunds,
    href: highlighted(PAYMENT_ROUTES.refunds.list, orderId),
  };
}

/**
 * Nút "Đợt chờ xuất kho →" sau khi Sale **giao lại**: người tiếp theo là Quản lý kho (release). Dòng nổi là đợt của ca
 * (khoá dòng `đơn:đợt` của danh sách đợt chờ xuất kho).
 */
export function redeliveryAction(
  failure: Pick<DeliveryFailureCase, "orderId" | "deliveryBatchId">,
  can: (code: PermissionCode) => boolean,
): ToastActionSpec | undefined {
  if (!can(ORDER_PERMISSIONS.release)) return undefined;
  return {
    label: TOAST_MESSAGES.nextStep.openReleasableBatches,
    href: highlighted(
      ADMIN_ROUTES.orders.releasableBatches,
      `${failure.orderId}:${failure.deliveryBatchId ?? "order"}`,
    ),
  };
}

/** Id toast: quyết định lặp lại trên cùng đối tượng thay toast cũ, không chồng. */
export const terminationToastId = (orderId: string) => `delivery-failure-terminated:${orderId}`;
export const redeliveryToastId = (caseId: string) => `delivery-failure-redelivery:${caseId}`;
