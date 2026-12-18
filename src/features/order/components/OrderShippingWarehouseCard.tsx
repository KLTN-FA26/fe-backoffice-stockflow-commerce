"use client";

import { ORDER_SHIPPING_WAREHOUSE_LABELS } from "@/constants";

import { isRouteLocked } from "../order-route-rules";
import { useOrderRoute, useShippingCoverage } from "../shipping-warehouse-queries";
import {
  isWarehouseLocked,
  routeOrderNeedsWarehouse,
  shippingWarehouseControl,
} from "../shipping-warehouse-rules";

import { ChooseShippingWarehouseAction } from "./shipping-warehouse/ChooseShippingWarehouseAction";
import { CoverageSummary } from "./shipping-warehouse/CoverageSummary";
import { OrderRouteSummary } from "./shipping-warehouse/OrderRouteSummary";

import type { PermissionCode } from "@/lib/auth";
import type { ShippingCoverage } from "../shipping-warehouse-schemas";
import type { Order } from "../types";

const L = ORDER_SHIPPING_WAREHOUSE_LABELS.card;

interface OrderShippingWarehouseCardProps {
  order: Pick<Order, "orderId" | "orderNumber" | "status">;
  can: (code: PermissionCode) => boolean;
}

function chosenText(coverage: ShippingCoverage): string {
  if (!coverage.warehouseId) return L.none;
  if (coverage.warehouseCode) return L.chosen(coverage.warehouseCode, coverage.warehouseName);
  return L.chosen(coverage.warehouseName ?? L.chosenUnknown);
}

/**
 * Kho xuất của đơn (docs 17 §4.2 bước 2-3, BR-22) và tình trạng giữ hàng ở đó. Hiện khi đơn Đã xác nhận / Đang chờ hàng
 * và người xem có mã quyền đọc hoặc ghi `sales-order-shipping-warehouses`.
 *
 * QUYET-DINH 18/12 bước 7 (HOP-DONG-API §8.1-8.2): đơn từ yêu cầu xin giá buộc theo phương án đã khoá — kho xuất chỉ đọc
 * (BE chọn tự động khi đơn xác nhận), không có nút chọn kho; đổi là "Xin đổi phương án" của Điều phối. Chỉ đơn không có
 * yêu cầu xin giá còn chọn tay, cho người có `sales-order-shipping-warehouses:UPDATE` (nay là Điều phối). Chưa tải được
 * phương án thì như đơn chọn tay: BE vẫn chặn bằng 409 ORDER_SHIPPING_WAREHOUSE_FROM_ROUTE. HOP-DONG-API-L6 §F(2): đơn
 * theo phương án Đã xác nhận mà chưa có kho (kho của phương án ngừng lúc xác nhận) → chọn tay được, chỉ trường hợp này.
 * UI-only — Backend phải re-check (`PUT /orders/{id}/shipping-warehouse`: quyền, bước của đơn, phương án, BR-22).
 */
export function OrderShippingWarehouseCard({ order, can }: OrderShippingWarehouseCardProps) {
  const control = shippingWarehouseControl(order, can);
  const route = useOrderRoute(order.orderId, { enabled: !!control });
  const coverage = useShippingCoverage(order.orderId, { enabled: !!control });
  if (!control) return null;
  const routeLocked = isRouteLocked(route.data);
  const hasChosen = !!coverage.data?.warehouseId;
  // F(2): phương án khoá nhưng đơn chưa có kho → như đơn chọn tay (ẩn tóm tắt kho của phương án không đổi gì)
  const routeWithoutWarehouse =
    routeLocked &&
    routeOrderNeedsWarehouse(
      order,
      coverage.data ? (coverage.data.warehouseId ?? null) : undefined,
    );
  const fromRoute = routeLocked && !routeWithoutWarehouse;
  const held = isWarehouseLocked(coverage.data);
  const manual = !fromRoute && !route.isPending && control.canChoose;
  return (
    <section
      id="order-shipping-warehouse"
      aria-label={L.title}
      className="border-border-default bg-bg-surface scroll-mt-20 rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-(--card-shadow)"
    >
      <h2 className="text-ink-primary mb-2 text-sm font-semibold">{L.title}</h2>
      {route.data && routeLocked && <OrderRouteSummary route={route.data} can={can} />}
      {coverage.isPending && <p className="text-ink-secondary text-xs">{L.loading}</p>}
      {coverage.isError && (
        <p role="alert" className="text-danger text-xs">
          {L.failed}
        </p>
      )}
      {coverage.data && !fromRoute && (
        <p className="text-ink-primary text-[0.8125rem] font-medium">{chosenText(coverage.data)}</p>
      )}
      {coverage.data && hasChosen && <CoverageSummary coverage={coverage.data} />}
      {coverage.data && !hasChosen && !fromRoute && (
        <p className="text-ink-secondary mt-1 text-xs">{L.noneHint}</p>
      )}
      {manual && !held && (
        <div className="mt-3">
          <ChooseShippingWarehouseAction order={order} hasChosen={hasChosen} />
        </div>
      )}
      {manual && held && <p className="text-ink-tertiary mt-3 text-xs">{L.locked}</p>}
    </section>
  );
}
