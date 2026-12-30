"use client";

import { PRODUCTION_ORDER_PERMISSIONS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { drawUpHrefFor } from "../production-link";
import { useOrderProductionOrders } from "../queries";
import { customLineCount, groupProductionOrdersByLine, isPastContract } from "../selectors";

import { LineProductionCell } from "./LineProductionCell";
import { ProductionStatusNotice } from "./OrderProductionOrders";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth";
import type { Order, OrderLine } from "../types";

/**
 * Sản xuất của các dòng in (docs 17 §4.3): dải báo trên tờ đơn hàng và dòng đơn sản xuất dưới tên từng hàng in. Đơn chỉ
 * hàng sẵn không gọi API. UI-only — Backend phải re-check (@RequiresPermission production-orders:READ, ProductionOrderController)
 */
export function useLineProduction(
  order: Order,
  can: (code: PermissionCode) => boolean,
): { notice: ReactNode; renderCell?: (line: OrderLine) => ReactNode } {
  const canRead = can(PRODUCTION_ORDER_PERMISSIONS.read);
  const hasCustomLines = customLineCount(order) > 0;
  const query = useOrderProductionOrders(order.orderId, { enabled: canRead && hasCustomLines });
  const byLine = groupProductionOrdersByLine(query.data ?? []);
  const state = !canRead || query.isError ? "unavailable" : query.isPending ? "loading" : "ready";
  const denied = query.error instanceof ApiError && query.error.status === 403;
  return {
    notice: hasCustomLines && <ProductionStatusNotice query={query} canRead={canRead} />,
    renderCell:
      canRead && !denied
        ? (line) => (
            <LineProductionCell
              entry={byLine.get(line.lineId)}
              state={state}
              drawUpHref={drawUpHrefFor(order, can)}
              expected={isPastContract(order.status)}
            />
          )
        : undefined,
  };
}
