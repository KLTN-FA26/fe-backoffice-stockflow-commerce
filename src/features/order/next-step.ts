/**
 * Việc tiếp theo của đơn (soát luồng 03/12, L2 + L3): ai làm bước kế tiếp và — nếu người đang xem làm được — nút của bước
 * đó. Hàm thuần: đọc trạng thái đơn + `releaseReadiness` của BE (BE-API L2), không tự suy điều kiện xuất kho.
 *
 * Tay đôi sau khi hợp đồng ký (docs 17 §4.2 bước 2-5, §4.3 bước 6): Sale chọn kho xuất (hệ thống giữ ngay số thùng đang
 * có) → đợt còn thiếu thì Điều phối lập đơn sản xuất → đợt giữ đủ thùng thì Quản lý kho xuất kho. Người không làm bước đó
 * thấy đang chờ ai; Quản lý kho thấy "chưa tới bước của kho" kèm lý do thay cho nút Xuất kho (L2: không bao giờ mời bấm
 * một lệnh sẽ bị từ chối). UI-only — Backend phải re-check mọi lệnh (BR-21, BR-22, BR-29).
 */

import {
  ADMIN_ROUTES,
  ORDER_NEXT_STEP_STRIP_LABELS as L,
  ORDER_RELEASE_READINESS_LABELS as R,
  ORDER_SHIPPING_WAREHOUSE_PERMISSIONS,
  PRODUCTION_ORDER_PERMISSIONS,
} from "@/constants";

import type { OrderNextStepActor } from "@/constants";
import type { PermissionCode } from "@/lib/auth";
import type { ReleaseReadiness } from "./release-readiness-schemas";
import type { Order, OrderReadStatus } from "./types";

export type OrderNextStepAction =
  | { kind: "anchor"; href: string }
  | { kind: "choose-warehouse" }
  | { kind: "draw-up"; href: string }
  | { kind: "release"; seq: number | null; enabled: boolean; reason: string | null };

export interface OrderNextStep {
  actor: OrderNextStepActor;
  text: string;
  action: OrderNextStepAction | null;
}

/** Trạng thái mà bước kế tiếp là việc kho / sản xuất (BE nhận lệnh xuất kho ở ba trạng thái này). */
const STOCK_STAGE: readonly OrderReadStatus[] = [
  "Confirmed",
  "Awaiting Stock",
  "Partially Fulfilled",
];

/** "Đợt N" của lệnh xuất kho kế tiếp; null với đơn không có lịch giao (`kind` ORDER). */
export const readinessSeq = (readiness: ReleaseReadiness): number | null =>
  readiness.kind === "ORDER" ? null : readiness.batchSeq;

/** Câu ngắn vì sao chưa xuất kho được (mã lạ → câu chung). */
export function readinessReasonText(readiness: ReleaseReadiness): string {
  if (readiness.reason === "ORDER_STOCK_NOT_HELD")
    return R.stockNotHeld(readinessSeq(readiness), readiness.heldCartons, readiness.neededCartons);
  return (readiness.reason && R.reasons[readiness.reason]) || R.fallback;
}

type Order4Step = Pick<Order, "orderId" | "status" | "releaseReadiness">;

/**
 * @param canRelease lệnh "Xuất kho" có trong thao tác được phép (trạng thái + `sales-order-releases:UPDATE`,
 *   `allowedOrderActions`) — người xem là Quản lý kho của bước này.
 */
export function orderNextStep(
  order: Order4Step,
  can: (code: PermissionCode) => boolean,
  canRelease: boolean,
): OrderNextStep | null {
  const { status } = order;
  if (status === "Draft" || status === "Pending Contract" || status === "Pending Payment")
    return {
      actor: status === "Pending Payment" ? "accountant" : "sales",
      text: L.contract[status],
      action: { kind: "anchor", href: L.contract.anchor },
    };
  const readiness = order.releaseReadiness;
  // BE cũ chưa trả `releaseReadiness`: không đoán — nút Xuất kho giữ cách gate cũ ở đầu trang
  if (!readiness || !STOCK_STAGE.includes(status)) return null;
  const seq = readinessSeq(readiness);
  const reason = readinessReasonText(readiness);
  const blockedRelease: OrderNextStepAction = { kind: "release", seq, enabled: false, reason };
  // Quản lý kho xem đơn chưa tới bước của mình: lý do thay cho nút
  const notYet = (actor: OrderNextStepActor): OrderNextStep => ({
    actor,
    text: L.notWarehouseYet(reason),
    action: blockedRelease,
  });

  if (readiness.releasable)
    return canRelease
      ? {
          actor: "warehouse",
          text: L.release.doing(seq, readiness.neededCartons),
          action: { kind: "release", seq, enabled: true, reason: null },
        }
      : { actor: "warehouse", text: L.release.waiting(seq), action: null };

  if (readiness.reason === "NO_SHIPPING_WAREHOUSE") {
    // UI-only — Backend phải re-check (PUT /orders/{id}/shipping-warehouse, BR-22)
    if (can(ORDER_SHIPPING_WAREHOUSE_PERMISSIONS.update))
      return {
        actor: "sales",
        text: L.chooseWarehouse.doing,
        action: { kind: "choose-warehouse" },
      };
    return canRelease
      ? notYet("sales")
      : { actor: "sales", text: L.chooseWarehouse.waiting, action: null };
  }

  if (readiness.reason === "ORDER_STOCK_NOT_HELD") {
    const { heldCartons: held, neededCartons: needed } = readiness;
    // Đơn sản xuất đã gửi → đơn Đang chờ hàng; còn Đã xác nhận = chưa có đơn sản xuất nào phủ phần thiếu
    if (status === "Confirmed") {
      // UI-only — Backend phải re-check (production-orders:CREATE, docs 17 §4.3 bước 6)
      if (can(PRODUCTION_ORDER_PERMISSIONS.create))
        return {
          actor: "coordinator",
          text: L.drawUp.doing(seq, held, needed),
          action: {
            kind: "draw-up",
            href: ADMIN_ROUTES.productionScheduleDrawUpFor(order.orderId, seq ?? undefined),
          },
        };
      return canRelease
        ? notYet("coordinator")
        : { actor: "coordinator", text: L.drawUp.waiting(seq, held, needed), action: null };
    }
    return canRelease
      ? notYet("coordinator")
      : { actor: "coordinator", text: L.awaitingStock(seq, held, needed), action: null };
  }

  // Lý do khác (đợt trước chưa bàn giao, hàng hoàn chờ quyết định…): chỉ Quản lý kho cần biết vì sao chưa xuất kho
  return canRelease ? notYet("warehouse") : null;
}
