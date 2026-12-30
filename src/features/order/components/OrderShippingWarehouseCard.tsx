"use client";

import { ORDER_DELIVERY_BATCH_PERMISSIONS, ORDER_SHIPPING_WAREHOUSE_LABELS } from "@/constants";

import { useDeliverySchedule } from "../queries";
import { useShippingCoverage, useShippingWarehouseOptions } from "../shipping-warehouse-queries";
import { isWarehouseLocked, shippingWarehouseControl } from "../shipping-warehouse-rules";

import { DeliverySettingRow, SETTING_NOTE_CLASS } from "./delivery/DeliverySettings";
import { ChooseShippingWarehouseAction } from "./shipping-warehouse/ChooseShippingWarehouseAction";
import { CoverageSummary } from "./shipping-warehouse/CoverageSummary";

import type { PermissionCode } from "@/lib/auth";
import type { ShippingCoverage } from "../shipping-warehouse-schemas";
import type { Order } from "../types";

const L = ORDER_SHIPPING_WAREHOUSE_LABELS.card;
const CHANGE_LOCK = ORDER_SHIPPING_WAREHOUSE_LABELS.dialog.changeLock;

interface OrderShippingWarehouseCardProps {
  order: Pick<Order, "orderId" | "orderNumber" | "status">;
  can: (code: PermissionCode) => boolean;
}

/**
 * Kho xuất của đơn (docs 17 §4.2 bước 2-3, BR-22): kho Sale đã chọn, tình trạng giữ hàng ở đó và nút chọn / đổi kho. Hiện
 * khi đơn Đã xác nhận / Đang chờ hàng và người xem có mã quyền đọc hoặc ghi `sales-order-shipping-warehouses` (Sale chọn;
 * quản lý kho xem để biết đơn đã giữ đủ hàng chưa trước khi release). Không đổi kho được nữa (đã giữ hàng ở kho hiện tại,
 * đã gửi đơn sản xuất cho kho đó…) thì không có nút, chỉ một dòng nói lý do — cùng `changeLock` hộp thoại dùng.
 * UI-only — Backend phải re-check (`PUT /orders/{id}/shipping-warehouse`: quyền, bước của đơn, BR-22).
 */
export function OrderShippingWarehouseCard({ order, can }: OrderShippingWarehouseCardProps) {
  const control = shippingWarehouseControl(order, can);
  const coverage = useShippingCoverage(order.orderId, { enabled: !!control });
  const hasChosen = !!coverage.data?.warehouseId;
  const held = isWarehouseLocked(coverage.data);
  const asksLock = !!control?.canChoose && hasChosen && !held;
  const options = useShippingWarehouseOptions(order.orderId, { enabled: asksLock });
  const readsSchedule = can(ORDER_DELIVERY_BATCH_PERMISSIONS.read);
  const schedule = useDeliverySchedule(order.orderId, { enabled: !!control && readsSchedule });
  if (!control) return null;
  const lock = (asksLock && options.data?.changeLock) || "NONE";
  const lockReason = held ? L.locked : lock === "NONE" ? null : CHANGE_LOCK[lock];
  // Chưa biết còn đổi được không thì chưa hiện nút; không tải được thì vẫn hiện, BE là bên quyết
  const checking = coverage.isPending || (asksLock && options.isPending);
  // The delivery schedule above lists what every batch holds: said here only when it does not (no right to it, not loaded)
  const scheduleShows = readsSchedule && !schedule.isError && schedule.data?.batches.length !== 0;
  const inSchedule = scheduleShows && !!coverage.data?.batches.length;
  return (
    <DeliverySettingRow
      id="order-shipping-warehouse"
      label={L.title}
      action={
        control.canChoose &&
        !lockReason &&
        !checking && <ChooseShippingWarehouseAction order={order} hasChosen={hasChosen} />
      }
    >
      {coverage.isPending && <span className="text-ink-secondary font-normal">{L.loading}</span>}
      {coverage.isError && (
        <span role="alert" className="text-danger font-normal">
          {L.failed}
        </span>
      )}
      {coverage.data && !hasChosen && L.none}
      {coverage.data && hasChosen && (
        <>
          <span>{warehouseNameOf(coverage.data)}</span>
          <CoverageSummary coverage={coverage.data} detailed={!inSchedule} />
        </>
      )}
      {control.canChoose && lockReason && (
        <span className={`${SETTING_NOTE_CLASS} font-normal`}>{lockReason}</span>
      )}
    </DeliverySettingRow>
  );
}

/** The warehouse by the name and code BE sends; without either the line still says that one was chosen. */
function warehouseNameOf({ warehouseCode: code, warehouseName: name }: ShippingCoverage): string {
  if (code) return L.chosen(code, name);
  return name ?? L.chosenUnknown;
}
