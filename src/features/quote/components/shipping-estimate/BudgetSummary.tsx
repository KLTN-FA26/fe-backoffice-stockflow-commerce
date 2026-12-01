import { QUOTE_SHIPPING_BUDGET_LABELS as B } from "@/constants/labels-quote-shipping";
import { FREIGHT_ESTIMATE_STATUS } from "@/constants/statuses";
import { formatMoney } from "@/lib/format/money";
import { formatRatePercent } from "@/lib/format/number";
import { roundHalfUp } from "@/features/quote/shipping-estimate-rules";
import { Notice } from "@/components/shared/Notice";

import type {
  FreightEstimateReadStatus,
  FreightNotPricedReason,
  FreightRouteKind,
} from "@/features/quote/types";

const S = B.summary;
const MONO = "font-[family-name:var(--font-mono)] tabular-nums";

/** The budget figures a run or a sent snapshot carries (HOP-DONG-API shipping-fee-2026-12-01 §1.4). */
export interface BudgetFigures {
  status: FreightEstimateReadStatus | null;
  notPricedReason: FreightNotPricedReason | null;
  routeKind: FreightRouteKind | null;
  contingencyPercent: number | null;
  estimatedCost: number | null;
  budget: number | null;
}

/** Why a budget could not be priced, in Vietnamese. */
export function notPricedText(reason: FreightNotPricedReason | null): string {
  return B.notPriced.reason[reason ?? "UNKNOWN"];
}

/**
 * VC-4: the vehicles' cost excluding VAT, the contingency snapshotted on the estimate (VC-14), the budget
 * `Σ (price × vehicles) × (1 + c%)` and the route. A `NOT_PRICED` estimate says why and that Sales type the surcharges
 * (§1.4: never an error). Internal only.
 */
export function BudgetSummary({ figures }: { figures: BudgetFigures }) {
  if (figures.status === FREIGHT_ESTIMATE_STATUS.NOT_PRICED)
    return (
      <Notice tone="warning">
        <span className="font-medium">{B.notPriced.title}</span>
        {`: ${notPricedText(figures.notPricedReason)}. ${B.notPriced.manual}`}
      </Notice>
    );
  const money = (value: number | null) =>
    value === null ? "—" : formatMoney(roundHalfUp(value, 0), "VND");
  return (
    <dl
      aria-label={S.region}
      className="grid grid-cols-2 gap-x-4 gap-y-1 text-[0.8125rem] sm:grid-cols-4"
    >
      <div>
        <dt className="text-ink-tertiary text-xs">{S.estimatedCost}</dt>
        <dd className={`text-ink-primary ${MONO}`}>{money(figures.estimatedCost)}</dd>
      </div>
      <div>
        <dt className="text-ink-tertiary text-xs">{S.contingency}</dt>
        <dd className={`text-ink-primary ${MONO}`}>
          {figures.contingencyPercent === null
            ? "—"
            : formatRatePercent(figures.contingencyPercent)}
        </dd>
      </div>
      <div>
        <dt className="text-ink-tertiary text-xs">{S.budget}</dt>
        <dd className={`text-ink-primary font-semibold ${MONO}`}>{money(figures.budget)}</dd>
      </div>
      <div>
        <dt className="text-ink-tertiary text-xs">{S.routeKind}</dt>
        <dd className="text-ink-primary">{B.routeKind[figures.routeKind ?? "UNKNOWN"]}</dd>
      </div>
    </dl>
  );
}
