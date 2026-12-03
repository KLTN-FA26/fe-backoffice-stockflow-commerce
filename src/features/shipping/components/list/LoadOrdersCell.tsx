"use client";

import Link from "next/link";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";
import { useCanOpenOrder } from "@/components/backoffice/BackToOrder";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";

import type { LoadRow } from "@/features/shipping/types";

const L = UI_LABELS.shipping.loads;

/** Số đơn hiện thẳng trong ô; phần còn lại gộp thành "+n" (đủ danh sách ở `title`). */
const VISIBLE_ORDERS = 2;

type LoadOrder = LoadRow["orders"][number];

/**
 * Cột "Đơn hàng" của danh sách chuyến: số đơn có lô trên chuyến. Mỗi số đơn là liên kết sang chi tiết đơn khi người xem
 * mở được màn đơn (`useCanOpenOrder`), không thì chữ thường. Đơn thiếu số (BE cũ) bị bỏ — không hiện id kỹ thuật lên UI.
 * UI-only — Backend phải re-check ở màn đơn.
 */
export function LoadOrdersCell({ orders }: { orders: LoadRow["orders"] }) {
  const canOpen = useCanOpenOrder();
  const named = orders.filter((order): order is LoadOrder & { orderNumber: string } =>
    Boolean(order.orderNumber),
  );
  if (named.length === 0) return <EmptyCell />;
  const shown = named.slice(0, VISIBLE_ORDERS);
  const hidden = named.slice(VISIBLE_ORDERS);
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
      {shown.map((order) =>
        canOpen ? (
          <Link
            key={order.orderId}
            href={ADMIN_ROUTES.orders.detail(order.orderId)}
            className={`${CELL.code} hover:underline`}
            onClick={(event) => event.stopPropagation()}
          >
            {order.orderNumber}
          </Link>
        ) : (
          <span key={order.orderId} className={CELL.ref}>
            {order.orderNumber}
          </span>
        ),
      )}
      {hidden.length > 0 && (
        <span
          className={CELL.sub}
          title={L.ordersMoreTitle(hidden.map((order) => order.orderNumber).join(", "))}
        >
          {L.ordersMore(hidden.length)}
        </span>
      )}
    </div>
  );
}
