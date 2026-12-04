"use client";

import { ORDER_FREIGHT_MARGIN_LABELS as L } from "@/constants/labels-order-freight-margin";
import { FREIGHT_PNL_PERMISSIONS } from "@/constants/permissions";
import { ApiError } from "@/lib/api/error";
import { formatMoney } from "@/lib/format/money";
import { formatRatePercent } from "@/lib/format/number";
import { chargedLessCost } from "@/lib/pricing/freight-margin";
import { Notice } from "@/components/shared/Notice";

import { useOrderFreightMargin } from "../../freight-margin";

import { FreightMarginBatches } from "./FreightMarginBatches";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth";
import type { OrderFreightMargin } from "../../freight-margin";

const MONO = "font-mono tabular-nums";
const vnd = (value: number | null) => (value === null ? "—" : formatMoney(value, "VND"));

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-ink-secondary">{label}</dt>
      <dd className={`text-ink-primary text-right ${MONO}`}>{children}</dd>
    </>
  );
}

function refusal(error: unknown): string {
  if (error instanceof ApiError && error.status === 404) return L.notFound;
  if (error instanceof ApiError && error.code === "CUSTOMER_OWNED_BY_OTHER_SALES")
    return L.otherSales;
  return L.loadFailed;
}

function budgetNote(margin: OrderFreightMargin): string | null {
  if (margin.notPricedReason) {
    const reasons: Readonly<Record<string, string>> = L.notPricedReasons;
    return L.notPriced(reasons[margin.notPricedReason] ?? reasons.UNKNOWN ?? "");
  }
  return margin.vehicleBudget === null ? L.noBudget : null;
}

/**
 * "Lãi / lỗ vận chuyển" (pricing plan 2026-12-03 §5, flow audit round 2 B7): the order's SHIPPING_FEE against the vehicle
 * budget its quote was sent with, whole and per batch, beside the fee by distance that send suggested. Only for
 * `reporting-freight-pnl:READ` — Sales Manager, Accountant, System admin (owner decision 2026-12-04; plain Sales do not
 * see it) — UI-only, the BE re-checks; nothing for anyone else. Placement open (D133).
 */
export function OrderFreightMarginCard({
  orderId,
  can,
}: {
  orderId: string;
  can: (code: PermissionCode) => boolean;
}) {
  const allowed = can(FREIGHT_PNL_PERMISSIONS.read);
  const query = useOrderFreightMargin(orderId, allowed);
  if (!allowed || query.isPending) return null;
  const margin = query.data;
  const note = margin ? budgetNote(margin) : null;
  const percent = margin?.marginPercent != null ? formatRatePercent(margin.marginPercent) : null;
  const contingency =
    margin?.contingencyPercent != null ? formatRatePercent(margin.contingencyPercent) : null;
  return (
    <section
      id="order-freight-margin"
      aria-labelledby="order-freight-margin-title"
      className="border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)]"
    >
      <h2
        id="order-freight-margin-title"
        className="text-ink-primary text-[0.9375rem] font-semibold"
      >
        {L.title}
      </h2>
      <p className="text-ink-tertiary mb-3 text-xs">
        {L.internal}
        {margin && ` · ${L.source(margin.quoteRevision)}`}
      </p>
      {query.isError && <Notice tone="warning">{refusal(query.error)}</Notice>}
      {margin && (
        <div className="space-y-3">
          {note && <Notice tone="info">{note}</Notice>}
          <dl className="grid grid-cols-[auto_1fr] gap-x-3.5 gap-y-1.5 text-[0.8125rem]">
            <Row label={L.charged}>{vnd(margin.shippingFeeCharged)}</Row>
            <Row label={L.vehicleCost}>{vnd(margin.vehicleCost)}</Row>
            <Row label={L.chargedLessCost}>{vnd(chargedLessCost(margin))}</Row>
            <Row label={L.vehicleBudget(contingency)}>{vnd(margin.vehicleBudget)}</Row>
            <Row label={L.distanceFee}>{vnd(margin.distanceFee)}</Row>
            <Row label={L.margin}>
              {margin.margin === null ? "—" : L.marginOf(vnd(margin.margin), percent)}
            </Row>
          </dl>
          <p className="text-ink-tertiary text-xs">{L.actualCostMissing}</p>
          <FreightMarginBatches batches={margin.batches} />
        </div>
      )}
    </section>
  );
}
