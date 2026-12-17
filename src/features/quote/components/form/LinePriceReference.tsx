"use client";

import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  CircleHelp,
  CircleMinus,
  RotateCw,
} from "lucide-react";

import { PRICE_CHECK_VERDICT_LABELS } from "@/constants/labels-quote-costing";
import { QUOTE_FORM_PRICING_LABELS as L } from "@/constants/labels-quote-form-pricing";
import { PRICE_CHECK_LABELS as C } from "@/constants/labels-quote-price-check";
import { PRICE_CHECK_VERDICT_TONES } from "@/constants/quote-costing";

import { localizedServerErrorMessage } from "@/lib/api/error-message";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { cn } from "@/lib/utils";

import { StatusTag } from "@/components/shared/StatusTag";
import { Button } from "@/components/ui/button";

import { LINE_BOX } from "./line-cell-classes";

import type { PriceCheckVerdict } from "@/constants/quote-costing";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { PriceCheckTierResponse } from "../../types";
import type { LinePriceCheck } from "./useLinePriceCheck";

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

/** What the line's "Xin giá vốn" slot is given (P3's `AskCostButton` props). */
export interface AskCostArgs {
  sku: string;
  cartons: number[];
  quoteId?: string;
  disabled?: boolean;
}
export type RenderAskCost = (args: AskCostArgs) => ReactNode;

const MUTED = "text-ink-tertiary";
const dash = <span className={MUTED}>—</span>;

/** One break's chip: the BE's verdict, its tone, the cost's last day in the title. An unknown verdict reads neutral. */
export function PriceCheckChip({ tier }: { tier: PriceCheckTierResponse }) {
  if (tier.verdict === "UNKNOWN")
    return <StatusTag className="text-xs">{L.unknownVerdict}</StatusTag>;
  const Icon = ICON[tier.verdict];
  const text = PRICE_CHECK_VERDICT_LABELS[tier.verdict];
  return (
    <StatusTag tone={PRICE_CHECK_VERDICT_TONES[tier.verdict]} className="text-xs">
      <Icon className="size-3" aria-hidden="true" />
      <span
        title={
          tier.costValidUntil ? `${C.costValidUntil} ${formatDate(tier.costValidUntil)}` : undefined
        }
      >
        {text}
      </span>
    </StatusTag>
  );
}

/** A break's rows stacked; the first sits on the input's line (`LINE_BOX`), "Từ N thùng" only with several breaks. */
function TierRows({
  tiers,
  render,
  align = "right",
}: {
  tiers: readonly PriceCheckTierResponse[];
  render: (tier: PriceCheckTierResponse) => ReactNode;
  align?: "right" | "left";
}) {
  const several = tiers.length > 1;
  return (
    <ul className="space-y-0.5">
      {tiers.map((tier) => (
        <li
          key={tier.cartons}
          className={cn(
            LINE_BOX,
            "flex-col justify-center gap-0",
            align === "right" ? "items-end" : "items-start",
          )}
        >
          {several && (
            <span className="text-ink-tertiary text-[0.6875rem]">
              {L.fromCartons(formatNumber(tier.cartons))}
            </span>
          )}
          {render(tier)}
        </li>
      ))}
    </ul>
  );
}

const money = (value: number | null | undefined) =>
  value == null ? dash : <span className="tabular-nums">{formatMoney(value, "VND")}</span>;

/** "Giá sàn" of each break, per carton, as the BE sent it; "—" without a band. */
export function FloorCell({ check }: { check: LinePriceCheck }) {
  if (!check.tiers) return <span className={cn(LINE_BOX, "justify-end")}>{dash}</span>;
  return (
    <div className={cn(check.status === "stale" && "opacity-60")}>
      <TierRows tiers={check.tiers} render={(tier) => money(tier.floorCartonPrice)} />
    </div>
  );
}

/** "Giá đề xuất" of each break, per carton, as the BE sent it. */
export function SuggestedCell({ check }: { check: LinePriceCheck }) {
  if (!check.tiers) return <span className={cn(LINE_BOX, "justify-end")}>{dash}</span>;
  return (
    <div className={cn(check.status === "stale" && "opacity-60")}>
      <TierRows tiers={check.tiers} render={(tier) => money(tier.suggestedCartonPrice)} />
    </div>
  );
}

/**
 * The line's "Kiểm giá" cell: the verdict of each break (BE `QuoteFloorCheck`, Sales' view — never "dưới giá vốn");
 * checking / kept-while-rechecking / failed states; a line with no cost offers "Xin giá vốn" through the slot the page
 * fills (`renderAskCost`, P3's button; nothing without it).
 */
export function VerdictCell({
  check,
  sku,
  quoteId,
  disabled,
  renderAskCost,
}: {
  check: LinePriceCheck;
  sku: string;
  quoteId?: string;
  disabled?: boolean;
  renderAskCost?: RenderAskCost;
}) {
  if (check.status === "idle" && !check.tiers) return <span className={LINE_BOX}>{dash}</span>;
  if (check.status === "error") {
    const why = localizedServerErrorMessage(check.error, {}, C.failed);
    return (
      <span role="alert" className={cn(LINE_BOX, "gap-1")}>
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
  if (!check.tiers)
    return (
      <p role="status" className={cn(LINE_BOX, "text-ink-secondary text-xs")}>
        {C.checking}
      </p>
    );
  const ask = check.notReadyCartons.length > 0 && renderAskCost;
  return (
    <div
      className={cn("min-w-0", check.status === "stale" && "opacity-60")}
      aria-busy={check.status === "stale"}
      aria-live="polite"
    >
      <TierRows
        tiers={check.tiers}
        align="left"
        render={(tier) => <PriceCheckChip tier={tier} />}
      />
      {ask && (
        <div className="mt-1">
          {renderAskCost({ sku, cartons: check.notReadyCartons, quoteId, disabled })}
        </div>
      )}
    </div>
  );
}
