import Link from "next/link";

import {
  ADMIN_ROUTES,
  PRODUCTION_LABELS,
  PRODUCTION_ORDER_STATUS_DISPLAY,
  PRODUCTION_ORDER_STATUS_LABELS,
} from "@/constants";
import { ORDER_DOCUMENT_LABELS } from "@/constants/labels-order-document";

import { formatNumber } from "@/lib/format";

import { DOC_CELL } from "@/components/shared/DocumentTable";
import { Skeleton } from "@/components/shared/Skeleton";
import { StatusDot } from "@/components/shared/StatusDot";

import type { LineProductionOrders } from "../selectors";

const L = ORDER_DOCUMENT_LABELS.lines;

/**
 * Who is making a printed line, under the product's name: each production order on one line (code, status, cartons received
 * of those ordered), or that there is none yet, with the way to draw one up for whoever may (docs 17 §4.3 step 6). A failed
 * load or a missing right is said once for the whole order (`ProductionStatusNotice`), not on every line.
 */
export function LineProductionCell({
  entry,
  state,
  drawUpHref,
  expected,
}: {
  entry: LineProductionOrders | undefined;
  state: "loading" | "ready" | "unavailable";
  drawUpHref?: string;
  /** The order is far enough for one to be missed: before the contract is signed nobody draws one up. */
  expected: boolean;
}) {
  if (state === "unavailable") return null;
  if (state === "loading")
    return expected ? (
      <Skeleton className="mt-1 h-4 w-40" aria-label={L.productionLoading} />
    ) : null;
  if (!entry || entry.length === 0)
    return expected ? (
      <span className={DOC_CELL.sub}>
        <span>{L.noProduction}</span>
        {drawUpHref && (
          <>
            {" · "}
            <Link href={drawUpHref} className="text-accent-text font-medium hover:underline">
              {PRODUCTION_LABELS.order.drawUpFromOrder}
            </Link>
          </>
        )}
      </span>
    ) : null;
  return (
    <ul className="mt-1 space-y-1">
      {entry.map((po) => (
        <li
          key={po.productionOrderId}
          aria-label={L.productionOrder(po.code)}
          className="text-ink-secondary flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs [&>*]:whitespace-nowrap"
        >
          <Link
            href={ADMIN_ROUTES.productionOrders.detail(po.productionOrderId)}
            className={`text-accent-text hover:underline ${DOC_CELL.code}`}
          >
            {po.code}
          </Link>
          <StatusDot
            domain="order"
            status={PRODUCTION_ORDER_STATUS_DISPLAY[po.status]}
            label={PRODUCTION_ORDER_STATUS_LABELS[po.status]}
            size="sm"
          />
          <span className="tabular-nums">
            {L.received(formatNumber(po.receivedCartons), formatNumber(po.cartons))}
          </span>
        </li>
      ))}
    </ul>
  );
}
