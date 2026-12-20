import Link from "next/link";

import {
  ADMIN_ROUTES,
  ORDER_LINE_TABLE_LABELS as L,
  PRODUCTION_LABELS,
  PRODUCTION_ORDER_STATUS_DISPLAY,
  PRODUCTION_ORDER_STATUS_LABELS,
} from "@/constants";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";
import { Skeleton } from "@/components/shared/Skeleton";
import { StatusDot } from "@/components/shared/StatusDot";

import type { LineProductionOrders } from "../selectors";

/**
 * Ô "Đơn SX" của một dòng in trong bảng dòng hàng: mỗi đơn sản xuất một dòng (mã + trạng thái + đã nhập x/y thùng), chưa
 * có thì lối "Lập đơn sản xuất" cho người lập được (docs 17 §4.3 bước 6). Lỗi / thiếu quyền đã báo ở cấp đơn.
 */
export function LineProductionCell({
  entry,
  state,
  drawUpHref,
}: {
  entry: LineProductionOrders | undefined;
  state: "loading" | "ready" | "unavailable";
  drawUpHref?: string;
}) {
  if (state === "unavailable") return <EmptyCell />;
  if (state === "loading")
    return <Skeleton className="h-4 w-24" aria-label="Đang tải đơn sản xuất" />;
  if (!entry || entry.length === 0)
    return (
      <span className={`${CELL.text} flex flex-col gap-0.5`}>
        <span>{L.noProduction}</span>
        {drawUpHref && (
          <Link href={drawUpHref} className="text-accent-text font-medium hover:underline">
            {PRODUCTION_LABELS.order.drawUpFromOrder}
          </Link>
        )}
      </span>
    );
  return (
    <ul className="space-y-1">
      {entry.map((po) => (
        <li
          key={po.productionOrderId}
          aria-label={L.productionOrder(po.code)}
          className="flex flex-wrap items-center gap-x-2 gap-y-0.5 [&>*]:whitespace-nowrap"
        >
          <Link
            href={ADMIN_ROUTES.productionOrders.detail(po.productionOrderId)}
            className={`${CELL.code} hover:underline`}
          >
            {po.code}
          </Link>
          <StatusDot
            domain="order"
            status={PRODUCTION_ORDER_STATUS_DISPLAY[po.status]}
            label={PRODUCTION_ORDER_STATUS_LABELS[po.status]}
          />
          <span className={CELL.sub}>{L.received(po.receivedCartons, po.cartons)}</span>
        </li>
      ))}
    </ul>
  );
}
