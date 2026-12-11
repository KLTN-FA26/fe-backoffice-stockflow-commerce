/**
 * Shipping — action-gating file đính kèm (feature-architecture §6): khi nào tải lên được biên bản giao nhận (POD) của lô giao.
 * Quyền + trạng thái quyết định; trả lý do tiếng Việt khi trạng thái chưa cho. File vận đơn của chuyến chỉ còn đọc (XR-2: bỏ
 * tải lên — hợp đồng P2), không có cổng tải lên.
 *
 * - POD (docs 09 §4.3 bước 2, BR-28, E16): `fulfillment-delivery-outcomes:UPDATE` (không cần APPROVE); chỉ lô đã giao
 *   (BE 409 SHIPMENT_STATE_CONFLICT).
 *
 * UI-only — Backend phải re-check (quyền, phạm vi kho, trạng thái; docs 09 BR-28).
 */

import { FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS } from "@/constants";
import { PACK_SHIPMENT_STATUS } from "@/constants/statuses";
import { SHIPPING_FILE_LABELS } from "@/constants/shipping-files";

import type { ShippingActor } from "./lifecycle";
import type { ShipmentRow } from "./types";

export interface AttachedFilesGate {
  /** Có quyền tải lên (nút / hộp tải lên chỉ hiện khi true). */
  readonly canUpload: boolean;
  /** Câu tiếng Việt khi người có quyền nhưng trạng thái chưa cho tải lên; `null` = tải lên được. */
  readonly blockedReason: string | null;
}

export function podFilesGate(
  status: ShipmentRow["status"],
  actor: ShippingActor,
): AttachedFilesGate {
  const L = SHIPPING_FILE_LABELS.pod;
  const canUpload = actor.can(FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS.update);
  let blockedReason: string | null = null;
  if (status === PACK_SHIPMENT_STATUS.DELIVERED) blockedReason = null;
  // Đã hoàn về kho / đã huỷ: không còn đường tới "đã giao" nên không có biên bản
  else if (status === PACK_SHIPMENT_STATUS.RETURNED || status === PACK_SHIPMENT_STATUS.CANCELLED)
    blockedReason = L.notApplicable;
  else blockedReason = L.notDelivered;
  // Người không có quyền chỉ xem danh sách: không nhắc họ phải ghi nhận giao
  return { canUpload, blockedReason: canUpload ? blockedReason : null };
}
