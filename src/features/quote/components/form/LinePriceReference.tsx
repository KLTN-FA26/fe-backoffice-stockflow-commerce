"use client";

import { PRICE_CHECK_LABELS as L } from "@/constants/labels-pricing-settings";

import { formatMoney } from "@/lib/format/money";
import { formatRatePercent } from "@/lib/format/number";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";

import { LinePriceVerdictChip } from "./LinePriceVerdict";
import { useLinePriceCheck } from "./useLinePriceCheck";

import type { PriceCheckLine } from "../../line-price-check-schemas";

const LOOK = {
  WITHIN: "ok",
  BELOW_FLOOR: "needsApproval",
  NO_REFERENCE: "noPrice",
  NOT_PRICED: "unknown",
} as const;

interface PriceReferenceFactsProps {
  line: PriceCheckLine;
  thresholdPercent: number;
}

export function PriceReferenceFacts({ line, thresholdPercent }: PriceReferenceFactsProps) {
  const price = (value: number | null) => (value === null ? "—" : formatMoney(value, "VND"));
  return (
    <div className="space-y-1 text-xs tabular-nums" aria-live="polite">
      <LinePriceVerdictChip verdict={LOOK[line.verdict]} label={L.verdicts[line.verdict]} />
      {line.referenceSource && (
        <p className="text-ink-secondary">{L.sources[line.referenceSource]}</p>
      )}
      <p>
        {L.reference}: {price(line.referenceUnitPrice)}/{L.unit} ·{" "}
        {price(line.referenceCartonPrice)}/{L.carton}
      </p>
      <p className="font-medium">
        {L.floor}: {price(line.floorUnitPrice)}/{L.unit} · {price(line.floorCartonPrice)}/{L.carton}
      </p>
      <p>
        {L.discount}:{" "}
        {line.discountPercent === null ? "—" : formatRatePercent(line.discountPercent)} ·{" "}
        {L.threshold}: {formatRatePercent(thresholdPercent)}
      </p>
      {!line.cartonPriceDivisible && (
        <p className="text-danger" role="alert">
          {L.indivisible}
        </p>
      )}
    </div>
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
  if (!query.ready) return null;
  if (query.isError)
    return (
      <p role="alert" className="text-ink-secondary text-xs">
        {L.failed}{" "}
        <Button type="button" variant="ghost" size="sm" onClick={() => void query.refetch()}>
          {L.retry}
        </Button>
      </p>
    );
  return (
    <div className={cn("min-w-64", query.isFetching && "opacity-70")}>
      {query.line && query.data ? (
        <PriceReferenceFacts line={query.line} thresholdPercent={query.data.thresholdPercent} />
      ) : (
        <p role="status" className="text-ink-secondary text-xs">
          {L.checking}
        </p>
      )}
    </div>
  );
}
