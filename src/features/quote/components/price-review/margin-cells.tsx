import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants";
import { PRICE_ZONE_LABELS } from "@/constants/labels-quote-costing";
import { PRICE_ZONE_TONES } from "@/constants/quote-costing";
import { formatMoney } from "@/lib/format/money";
import { formatRatePercent } from "@/lib/format/number";
import { cn } from "@/lib/utils";
import { StatusTag } from "@/components/shared/StatusTag";

import type { PriceReviewMarginLine } from "@/features/quote/types";

const M = QUOTE_PRICE_REVIEW_LABELS.margins;
const DASH = "—";

type Zone = PriceReviewMarginLine["zone"];

/** VND per unit; null reads "—". A negative amount is a fact shown in the negative style, not an error. */
export function money(value: number | null | undefined): string {
  return value == null ? DASH : formatMoney(value, "VND");
}

/** The zone as a tag (BE AT_OR_ABOVE_SUGGESTED / DISCRETION / BELOW_FLOOR / BELOW_COST); unknown or none reads "—". */
export function ZoneTag({ zone }: { zone: Zone }) {
  if (zone == null || zone === "UNKNOWN") return <span className="text-ink-tertiary">{DASH}</span>;
  return <StatusTag tone={PRICE_ZONE_TONES[zone]}>{PRICE_ZONE_LABELS[zone]}</StatusTag>;
}

/** The figure the break was submitted with, under the one shown, only when they differ (BE `submitted*`). */
export function SubmittedMoney({
  now,
  submitted,
}: {
  now: number | null | undefined;
  submitted: number | null | undefined;
}) {
  if (submitted == null || submitted === now) return null;
  return (
    <span className="text-ink-tertiary block font-sans text-xs font-normal">
      {M.submitted(money(submitted))}
    </span>
  );
}

/** The zone the break was submitted in, when it is not the zone shown. */
export function SubmittedZone({ now, submitted }: { now: Zone; submitted: Zone }) {
  if (submitted == null || submitted === "UNKNOWN" || submitted === now) return null;
  return (
    <span className="text-ink-tertiary mt-0.5 block text-xs">
      {M.submitted(PRICE_ZONE_LABELS[submitted])}
    </span>
  );
}

/**
 * The margin per unit (`price − cost`) and on price (`(price − cost) / price`, percent to two decimals, null at a zero
 * price), as the BE worked them out — the FE computes nothing. Below cost both are negative and read in the danger ink.
 */
export function MarginCell({
  amount,
  percent,
}: {
  amount: number | null | undefined;
  percent: number | null | undefined;
}) {
  if (amount == null) return <span className="text-ink-tertiary">{DASH}</span>;
  return (
    <span className={cn("block", amount < 0 && "text-danger")} data-negative={amount < 0}>
      {money(amount)}
      {percent != null && (
        <span
          className={cn(
            "block font-sans text-xs font-normal",
            amount < 0 ? "text-danger" : "text-ink-tertiary",
          )}
        >
          {formatRatePercent(percent)}
        </span>
      )}
    </span>
  );
}
