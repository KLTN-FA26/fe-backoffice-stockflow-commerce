"use client";

import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { ORDER_LOT_TRACE_LABELS as L } from "@/constants/labels-order";
import { LOT_TRACE_PERMISSIONS } from "@/constants/permissions";

import { DeliverySettingRow } from "./delivery/DeliverySettings";

import type { PermissionCode } from "@/lib/auth";

/** `/admin/inventory/lots?orderId=` — màn truy xuất lô điền sẵn đơn (§E10), BE lọc `GET /inventory/lots?orderId=` (L-1). */
export const lotTraceHrefFor = (orderId: string) =>
  `${ADMIN_ROUTES.lots.list}?${new URLSearchParams({ orderId }).toString()}`;

/**
 * "Truy xuất lô" của đơn (HOP-DONG-API-1 §E5): chỉ người mở được màn truy xuất lô (`inventory-lot-traces:VIEW_PAGE`) thấy
 * link — không có thì không hiện gì (không có link dẫn vào trang 403). UI-only — Backend phải re-check
 * (`inventory-lot-traces:READ` ở `GET /inventory/lots`).
 */
export function OrderLotTraceLink({
  orderId,
  can,
}: {
  orderId: string;
  can: (code: PermissionCode) => boolean;
}) {
  if (!can(LOT_TRACE_PERMISSIONS.viewPage)) return null;
  return (
    <DeliverySettingRow
      label={L.title}
      action={
        <Link
          href={lotTraceHrefFor(orderId)}
          className="text-accent-text text-[0.8125rem] font-medium hover:underline"
        >
          {L.link}
        </Link>
      }
    >
      <span className="font-normal">{L.hint}</span>
    </DeliverySettingRow>
  );
}
