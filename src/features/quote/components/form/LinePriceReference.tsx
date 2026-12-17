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
import { PRICE_CHECK_LABELS as L } from "@/constants/labels-quote-price-check";
import { PRICE_CHECK_VERDICT_TONES } from "@/constants/quote-costing";

import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { cn } from "@/lib/utils";

import { StatusTag } from "@/components/shared/StatusTag";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { useLinePriceCheck } from "./useLinePriceCheck";

import type { PriceCheckVerdict } from "@/constants/quote-costing";
import type { LucideIcon } from "lucide-react";
import type { PriceCheckLine } from "../../line-price-check-schemas";

/** Icon of each verdict beside its words (WCAG 1.4.1: never colour alone); UNKNOWN reads as "no cost". */
const ICON: Record<PriceCheckVerdict, LucideIcon> = {
  AT_OR_ABOVE_SUGGESTED: CheckCircle2,
  DISCRETION: CircleMinus,
  BELOW_FLOOR: AlertTriangle,
  NO_COST: CircleHelp,
  COST_EXPIRED: CircleHelp,
  BELOW_LOWEST_BREAK: CircleHelp,
  NOT_PRICED: CircleDashed,
};

const known = (verdict: PriceCheckLine["verdict"]): PriceCheckVerdict =>
  verdict === "UNKNOWN" ? "NO_COST" : verdict;

/** The chip's tooltip: the verdict in full, the floor and the suggestion per carton, the cost's end. BE figures as sent. */
export function PriceReferenceFacts({ line }: { line: PriceCheckLine }) {
  const price = (value: number | null) =>
    value === null ? "—" : `${formatMoney(value, "VND")}/${L.carton}`;
  return (
    <div className="space-y-1.5 text-left text-xs">
      <p className="font-medium">{PRICE_CHECK_VERDICT_LABELS[known(line.verdict)]}</p>
      <dl className="grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5 whitespace-nowrap tabular-nums">
        <dt className="opacity-80">{L.floor}</dt>
        <dd className="text-right font-medium">{price(line.floorCartonPrice)}</dd>
        <dt className="opacity-80">{L.suggested}</dt>
        <dd className="text-right">{price(line.suggestedCartonPrice)}</dd>
        {line.costValidUntil && (
          <>
            <dt className="opacity-80">{L.costValidUntil}</dt>
            <dd className="text-right">{formatDate(line.costValidUntil)}</dd>
          </>
        )}
      </dl>
    </div>
  );
}

/** The line's "Kiểm giá" cell: ONE short chip of the BE's verdict; floor and suggestion in its tooltip. */
export function PriceCheckChip({ line }: { line: PriceCheckLine }) {
  const verdict = known(line.verdict);
  const Icon = ICON[verdict];
  const text = PRICE_CHECK_VERDICT_LABELS[verdict];
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={text}
            className="focus-visible:ring-border-strong inline-flex max-w-full cursor-default rounded-(--r-sm) outline-none focus-visible:ring-2"
          >
            <StatusTag tone={PRICE_CHECK_VERDICT_TONES[verdict]} className="text-xs">
              <Icon className="size-3" aria-hidden="true" />
              {text}
            </StatusTag>
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="block max-w-sm px-3 py-2">
          <PriceReferenceFacts line={line} />
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

interface LinePriceReferenceProps {
  customerId: string;
  sku: string;
  cartons: string;
  cartonPrice: string;
}

export function LinePriceReference({
  customerId,
  sku,
  cartons,
  cartonPrice,
}: LinePriceReferenceProps) {
  const query = useLinePriceCheck(customerId, sku, cartons, cartonPrice);
  if (!query.ready) return <span className="text-ink-tertiary text-sm">—</span>;
  if (query.isError)
    return (
      <span role="alert" className="inline-flex items-center">
        <span className="sr-only">{L.failed}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 gap-1 px-2 text-xs"
          title={L.failed}
          onClick={() => void query.refetch()}
        >
          <RotateCw className="size-3" aria-hidden="true" />
          {L.retry}
        </Button>
      </span>
    );
  return (
    <div className={cn("min-w-0", query.isFetching && "opacity-70")} aria-live="polite">
      {query.line ? (
        <PriceCheckChip line={query.line} />
      ) : (
        <p role="status" className="text-ink-secondary text-xs">
          {L.checking}
        </p>
      )}
    </div>
  );
}
