"use client";

import { RotateCw } from "lucide-react";

import { QUOTE_FORM_PRICING_LABELS as L } from "@/constants/labels-quote-form-pricing";
import { PRICE_CHECK_LABELS as C } from "@/constants/labels-quote-price-check";

import { localizedServerErrorMessage } from "@/lib/api/error-message";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";

import { LINE_FIGURE, LINE_SUB } from "./line-cell-classes";
import { TierVerdict } from "./LineVerdictText";

import type { ReactNode } from "react";
import type { PriceCheckTierResponse } from "../../types";
import type { LinePriceCheck } from "./useLinePriceCheck";

/**
 * The breaks of a line, one under the other. A line has one price now (HOP-DONG-API 2026-12-18 §6.7), standing on the
 * input's line; "Từ N thùng" shows only for an old line that still answers several breaks.
 */
function TierRows({
  tiers,
  price,
  under,
}: {
  tiers: readonly PriceCheckTierResponse[];
  price: (tier: PriceCheckTierResponse) => number | null | undefined;
  under?: (tier: PriceCheckTierResponse) => ReactNode;
}) {
  const several = tiers.length > 1;
  return (
    <ul className={cn("text-ink-secondary text-right", several && "space-y-1 py-1.5")}>
      {tiers.map((tier) => {
        const value = price(tier);
        return (
          <li key={tier.cartons}>
            {several && (
              <span className={cn(LINE_SUB, "block")}>
                {L.fromCartons(formatNumber(tier.cartons))}
              </span>
            )}
            <span className={several ? "block tabular-nums" : LINE_FIGURE}>
              {value == null ? "—" : formatMoney(value, "VND")}
            </span>
            {under?.(tier)}
          </li>
        );
      })}
    </ul>
  );
}

const dash = <span className={cn(LINE_FIGURE, "text-ink-tertiary")}>—</span>;

/** Without a band the BE's verdict says why (no cost, a cost that ran out), not how the price typed stands. */
const hasBand = (tier: PriceCheckTierResponse) =>
  tier.floorCartonPrice != null || tier.suggestedCartonPrice != null;

/**
 * The BE's verdict on the price typed (`QuoteFloorCheck`, Sales' view — never "dưới giá vốn"), right under that price. An
 * old line checked at several breaks has a verdict per break: they stand beside the breaks (`SuggestedCell`).
 */
export function PriceVerdict({ check }: { check: LinePriceCheck }) {
  const only = check.tiers?.length === 1 ? check.tiers[0] : null;
  // The last band still stands when the next check fails; its verdict on the price typed since does not.
  const verdict = only && check.status !== "error" && hasBand(only) ? only : null;
  return (
    <p
      aria-live="polite"
      className={cn("text-right leading-4", check.status === "stale" && "opacity-60")}
    >
      {verdict && <TierVerdict tier={verdict} />}
    </p>
  );
}

/** "Giá sàn" of each break, per carton, as the BE sent it; "—" without a band. */
export function FloorCell({ check }: { check: LinePriceCheck }) {
  if (!check.tiers) return dash;
  return (
    <div className={cn(check.status === "stale" && "opacity-60")}>
      <TierRows tiers={check.tiers} price={(tier) => tier.floorCartonPrice} />
    </div>
  );
}

/** The check failed: why, in the title, and the way to ask again. */
function RetryButton({ check }: { check: LinePriceCheck }) {
  const why = localizedServerErrorMessage(check.error, {}, C.failed);
  return (
    <span role="alert" className={LINE_FIGURE}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-7 gap-1 px-2 text-xs"
        title={why}
        aria-label={`${why}. ${C.retry}`}
        onClick={check.retry}
      >
        <RotateCw className="size-3" aria-hidden="true" />
        {C.retry}
      </Button>
    </span>
  );
}

/**
 * "Giá đề xuất" of each break as the BE sent it, and under it the way to take it (`action`), or why there is none. A cost
 * that expired is the accountant's to extend (§6.4), not asked from here.
 */
export function SuggestedCell({ check, action }: { check: LinePriceCheck; action?: ReactNode }) {
  const failed = check.status === "error";
  if (!check.tiers) {
    if (failed) return <RetryButton check={check} />;
    return check.status === "idle" ? (
      dash
    ) : (
      <p role="status" className={cn(LINE_FIGURE, "text-ink-secondary text-xs")}>
        {C.checking}
      </p>
    );
  }
  const stale = check.status === "stale";
  const several = check.tiers.length > 1;
  return (
    <div className={cn(stale && "opacity-60")} aria-busy={stale} aria-live="polite">
      <TierRows
        tiers={check.tiers}
        price={(tier) => tier.suggestedCartonPrice}
        under={(tier) => !failed && (several || !hasBand(tier)) && <TierVerdict tier={tier} />}
      />
      {action}
      {failed && <RetryButton check={check} />}
    </div>
  );
}
