import { AlertTriangle, CheckCircle2, CircleDashed, CircleHelp, CircleMinus } from "lucide-react";

import { PRICE_CHECK_VERDICT_LABELS } from "@/constants/labels-quote-costing";
import { QUOTE_FORM_PRICING_LABELS as L } from "@/constants/labels-quote-form-pricing";
import { PRICE_CHECK_LABELS as C } from "@/constants/labels-quote-price-check";
import { PRICE_CHECK_VERDICT_TONES } from "@/constants/quote-costing";

import { formatDate } from "@/lib/format/date";
import { cn } from "@/lib/utils";

import type { PriceCheckVerdict } from "@/constants/quote-costing";
import type { LucideIcon } from "lucide-react";
import type { PriceCheckTierResponse } from "../../types";

/** Icon of each verdict beside its words (WCAG 1.4.1: never colour alone). */
const ICON: Record<PriceCheckVerdict, LucideIcon> = {
  AT_OR_ABOVE_SUGGESTED: CheckCircle2,
  DISCRETION: CircleMinus,
  BELOW_FLOOR: AlertTriangle,
  NO_COST: CircleHelp,
  COST_EXPIRED: CircleHelp,
  BELOW_LOWEST_BREAK: CircleHelp,
  NOT_PRICED: CircleDashed,
};

const TONE_TEXT = {
  positive: "text-positive-ink",
  neutral: "text-ink-secondary",
  warning: "text-warning-ink",
  danger: "text-danger",
} as const;

/** The BE's verdict on a price in words with its icon, no frame: the table has lines enough. */
export function VerdictText({ verdict, title }: { verdict: PriceCheckVerdict; title?: string }) {
  const Icon = ICON[verdict];
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 text-xs leading-4 font-medium whitespace-nowrap",
        TONE_TEXT[PRICE_CHECK_VERDICT_TONES[verdict]],
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {PRICE_CHECK_VERDICT_LABELS[verdict]}
    </span>
  );
}

/** One break's verdict, the cost's last day in the title. A verdict this screen does not know reads neutral. */
export function TierVerdict({ tier }: { tier: PriceCheckTierResponse }) {
  if (tier.verdict === "UNKNOWN")
    return <span className="text-ink-secondary text-xs leading-4">{L.unknownVerdict}</span>;
  return (
    <VerdictText
      verdict={tier.verdict}
      title={
        tier.costValidUntil ? `${C.costValidUntil} ${formatDate(tier.costValidUntil)}` : undefined
      }
    />
  );
}
