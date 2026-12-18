/**
 * Phương án đã khoá của đơn — gating hiển thị, pure (QUYET-DINH 18/12 bước 7-8, HOP-DONG-API 18/12 §8.1, §5).
 *
 * UI-only — Backend phải re-check: BE bỏ xưởng in khỏi JSON với người không có `production-dispatch:READ`;
 * `POST /pricing-requests/{id}/route-changes` cần `production-route-changes:CREATE` và từ chối khi đã có yêu cầu đổi mở
 * (409 ROUTE_CHANGE_NOT_ALLOWED, reason ONE_OPEN).
 */

import { PRODUCTION_DISPATCH_PERMISSIONS } from "@/constants";
import { ORDER_ROUTE_CHANGE_PERMISSIONS } from "@/constants/labels-order-route";

import type { PermissionCode } from "@/lib/auth";
import type { OrderRoute, OrderRouteRef } from "./order-route-schemas";

export interface OrderRouteView {
  /** Xưởng in theo dòng — rỗng với Sale (không bao giờ thấy xưởng). */
  readonly producers: readonly { orderLineId: string; sku: string; producer: OrderRouteRef }[];
  /** Có link "Xin đổi phương án" (Điều phối, chưa có yêu cầu đổi đang mở). */
  readonly canAskChange: boolean;
  readonly changeOpen: boolean;
}

/** Đơn buộc theo phương án đã khoá: kho xuất chỉ đọc, không có hộp thoại chọn kho. */
export const isRouteLocked = (route: OrderRoute | undefined): route is OrderRoute =>
  route?.fromRoute === true;

export function orderRouteView(
  route: OrderRoute,
  can: (code: PermissionCode) => boolean,
): OrderRouteView {
  const seesProducers = can(PRODUCTION_DISPATCH_PERMISSIONS.read);
  const producers = seesProducers
    ? route.lines.flatMap(({ orderLineId, sku, producer }) =>
        producer ? [{ orderLineId, sku, producer }] : [],
      )
    : [];
  const changeOpen = !!route.openRouteChange;
  return {
    producers,
    changeOpen,
    canAskChange:
      !!route.pricingRequestId && !changeOpen && can(ORDER_ROUTE_CHANGE_PERMISSIONS.create),
  };
}

/** "Kho Hà Nội (HN01)" — tên kèm mã, như thẻ Kho xuất. */
export const refLabel = (ref: Pick<OrderRouteRef, "code" | "name">): string =>
  ref.name && ref.name !== ref.code ? `${ref.name} (${ref.code})` : ref.code;
