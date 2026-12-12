/**
 * Shipping — action-gating lô giao (feature-architecture §6).
 *
 * Bảng `SHIPMENT_TRANSITIONS` (lib/domain, docs 09 §5). Bên vận chuyển gắn vào xe khi ghi nhận đặt xe, không còn chọn bên vận chuyển
 * cho từng lô. Kết quả giao (hợp đồng P5, docs 09 BR-50): tài xế ghi trên app; Quản lý kho nhập thay trên web với
 * `fulfillment-delivery-outcomes:UPDATE` + `:APPROVE` (như endpoint cũ). Hàng hoàn về (`RETURNED`) do hệ thống ghi khi xác nhận
 * phiếu Hàng hoàn — không còn ghi tay. UI-only — Backend phải re-check (quyền + trạng thái).
 */

import {
  FULFILLMENT_DELIVERY_CORRECTION_PERMISSIONS,
  FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
  UI_LABELS,
} from "@/constants";
import { PACK_SHIPMENT_STATUS } from "@/constants/statuses";

import { correctionResults } from "./outcome-correction-selectors";

import type { ShippingActor } from "./lifecycle";
import type { ShipmentRow } from "./types";

const N = UI_LABELS.shipping.shipment.noActions;
const OUTCOME = FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS;

/**
 * Nhập thay kết quả giao (hợp đồng P5, GT-16, docs 09 §4.3, BR-50): lô còn `HANDED_OVER` (mỗi lô ghi một lần — đã có kết quả
 * thì BE 409 SHIPMENT_ALREADY_SETTLED); quyền như endpoint cũ — UPDATE + APPROVE (BE 403 nếu thiếu APPROVE). Thiếu mốc
 * "Đã tới nơi" BE tự ghi mốc nhập thay cùng bước. UI-only — Backend phải re-check.
 */
export function canRecordOnBehalf(
  shipment: Pick<ShipmentRow, "status">,
  actor: ShippingActor,
): boolean {
  return (
    shipment.status === PACK_SHIPMENT_STATUS.HANDED_OVER &&
    actor.can(OUTCOME.update) &&
    actor.can(OUTCOME.approve)
  );
}

/**
 * Câu thay cho nút khi không có kết quả nào ghi nhận được. Lô chưa bàn giao thì không cần câu nào (trạng thái trên đầu
 * trang đã nói rõ) → `null`.
 */
export function noOutcomeReason(
  shipment: Pick<ShipmentRow, "status">,
  actor: ShippingActor,
): string | null {
  if (!actor.can(OUTCOME.update)) return N.viewOnly;
  if (shipment.status === PACK_SHIPMENT_STATUS.READY_TO_DISPATCH) return null;
  // P5: kết quả chỉ ghi một lần khi lô còn trên đường; lô đã có kết quả không còn thao tác ghi
  if (shipment.status !== PACK_SHIPMENT_STATUS.HANDED_OVER) return N.terminal;
  return N.needsApproval;
}

/**
 * Quản lý kho sửa kết quả giao (docs 09 §4.3 bước 10, §5.1; hợp đồng P6): lô có kết quả ĐÃ GIAO / ĐÃ GIAO, CÓ NGOẠI LỆ / GIAO
 * THẤT BẠI (`OUTCOME_CORRECTIONS`) và người dùng có `fulfillment-delivery-corrections:UPDATE` (quyền giữ như cũ). Đơn đã hoàn tất,
 * thùng đã nhập Hàng hoàn do BE từ chối (409) — FE không đoán. UI-only — Backend phải re-check.
 */
export function canCorrectOutcome(
  shipment: Pick<ShipmentRow, "status">,
  actor: ShippingActor,
): boolean {
  return (
    correctionResults(shipment.status).length > 0 &&
    actor.can(FULFILLMENT_DELIVERY_CORRECTION_PERMISSIONS.update)
  );
}

/**
 * Có tải được biên bản giao nhận (PDF) của lô không: cần `fulfillment-shipments:READ`; lô đã huỷ không có biên bản (BE 409
 * SHIPMENT_STATE_CONFLICT). UI-only — Backend phải re-check (quyền + trạng thái).
 */
export function canDownloadDeliveryNote(
  shipment: Pick<ShipmentRow, "status">,
  actor: ShippingActor,
): boolean {
  return actor.can(SHIPMENT_PERMISSIONS.read) && shipment.status !== "CANCELLED";
}

/** Bước của vòng đời hiển thị ở đầu trang chi tiết lô — mã trạng thái BE, nhãn do màn hình lấy. */
export type ShipmentLifecycleStep = Exclude<ShipmentRow["status"], "UNKNOWN">;

/**
 * Vòng đời lô giao cho thanh bước ở đầu trang: Sẵn sàng xuất → Đã bàn giao → Đã giao. Kết quả khác "đã giao" thay bước
 * cuối bằng chính kết quả (giao thất bại đang là bước hiện tại vì còn sửa / giao lại được; hàng hoàn về kho là đã xong);
 * huỷ là nhánh riêng sau "Sẵn sàng xuất" (docs 09 §5). `current` = chỉ số bước hiện tại, bằng số bước = đã qua hết.
 */
export function shipmentLifecycle(status: ShipmentRow["status"]): {
  steps: ShipmentLifecycleStep[];
  current: number;
} {
  const S = PACK_SHIPMENT_STATUS;
  switch (status) {
    case S.CANCELLED:
      return { steps: [S.READY_TO_DISPATCH, S.CANCELLED], current: 2 };
    case S.DELIVERY_FAILED:
      return { steps: [S.READY_TO_DISPATCH, S.HANDED_OVER, S.DELIVERY_FAILED], current: 2 };
    case S.RETURNED:
      return { steps: [S.READY_TO_DISPATCH, S.HANDED_OVER, S.RETURNED], current: 3 };
    case S.DELIVERED:
      return { steps: [S.READY_TO_DISPATCH, S.HANDED_OVER, S.DELIVERED], current: 3 };
    case S.DELIVERED_WITH_EXCEPTIONS:
      return {
        steps: [S.READY_TO_DISPATCH, S.HANDED_OVER, S.DELIVERED_WITH_EXCEPTIONS],
        current: 3,
      };
    case S.HANDED_OVER:
      return { steps: [S.READY_TO_DISPATCH, S.HANDED_OVER, S.DELIVERED], current: 1 };
    default:
      return { steps: [S.READY_TO_DISPATCH, S.HANDED_OVER, S.DELIVERED], current: 0 };
  }
}
