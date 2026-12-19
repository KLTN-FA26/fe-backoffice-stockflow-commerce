"use client";

import Link from "next/link";
import { GitBranch } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { ORDER_ROUTE_LABELS } from "@/constants/labels-order-route";
import { formatDateTime } from "@/lib/format/date";

import { Button } from "@/components/ui/button";

import { orderRouteView, refLabel } from "../../order-route-rules";
import { ORDER_ACTION_BUTTON } from "../useOrderActionDialog";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth";
import type { OrderRoute } from "../../order-route-schemas";

const L = ORDER_ROUTE_LABELS;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-secondary shrink-0">{label}</dt>
      <dd className="text-ink-primary min-w-0 text-right">{children}</dd>
    </div>
  );
}

/**
 * Phương án đã khoá của đơn, chỉ đọc (QUYET-DINH 18/12 bước 7): kho xuất, xưởng in theo dòng (chỉ người được xem xưởng),
 * lúc khoá. Đổi là ngoại lệ (bước 8): Điều phối mở màn "Đổi phương án" của yêu cầu xin giá.
 */
export function OrderRouteSummary({
  route,
  can,
}: {
  route: OrderRoute;
  can: (code: PermissionCode) => boolean;
}) {
  const view = orderRouteView(route, can);
  return (
    <div className="space-y-2 text-xs" aria-label={L.title} role="group">
      <p className="text-ink-tertiary font-medium">
        {L.title}
        {route.lockedAt && ` · ${L.lockedAt(formatDateTime(route.lockedAt))}`}
      </p>
      <dl className="space-y-0.5">
        <Row label={L.warehouse}>{route.warehouse ? refLabel(route.warehouse) : L.noWarehouse}</Row>
        {route.requestNumber && (
          <Row label={L.request}>
            <span className="font-[family-name:var(--font-mono)]">{route.requestNumber}</span>
          </Row>
        )}
        {view.producers.map((line) => (
          <Row key={line.orderLineId} label={`${L.producers} · ${line.sku}`}>
            {refLabel(line.producer)}
          </Row>
        ))}
      </dl>
      {view.canAskChange && route.pricingRequestId && (
        <Button asChild variant="outline" size="sm" className={ORDER_ACTION_BUTTON}>
          <Link href={ADMIN_ROUTES.pricingRequests.detail(route.pricingRequestId)}>
            <GitBranch className="size-3.5" /> {L.askChange}
          </Link>
        </Button>
      )}
      {view.changeOpen && <p className="text-warning-ink">{L.changeOpen}</p>}
    </div>
  );
}
