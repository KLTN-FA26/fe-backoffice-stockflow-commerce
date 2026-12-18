import {
  PLATE_FEE_REASON_LABELS,
  PRICE_CHECK_VERDICT_LABELS,
} from "@/constants/labels-quote-costing";
import { QUOTE_FORM_PRICING_LABELS as PL } from "@/constants/labels-quote-form-pricing";

import { ApiError } from "@/lib/api/error";
import { PLATE_FEE_REASONS } from "@/constants/quote-costing";
import { formatNumber } from "@/lib/format/number";

import { quoteErrorMessage } from "@/features/quote/errors";

export const QUOTE_PRICING_NOT_READY = "QUOTE_PRICING_NOT_READY";

/** One line of BE `QuoteService.requirePricingReady`'s `details.lines`. */
export interface NotReadyLine {
  lineNo: number;
  sku: string;
  cartons: number;
  reason: string;
}

const PLATE_REASONS: readonly string[] = PLATE_FEE_REASONS;

const REASONS: Readonly<Record<string, string>> = {
  ...PRICE_CHECK_VERDICT_LABELS,
  ...PLATE_FEE_REASON_LABELS,
};

/**
 * The lines of a 409 `QUOTE_PRICING_NOT_READY` (network data: read defensively; a malformed entry is left out). `reason`
 * is the break's missing cost (NO_COST / COST_EXPIRED / BELOW_LOWEST_BREAK) or the plate fee's
 * (PLATE_REMAKE_COST_MISSING / PLATE_COST_MISSING / PLATE_SET_MISSING).
 */
export function notReadyLines(error: unknown): NotReadyLine[] {
  if (!(error instanceof ApiError) || error.code !== QUOTE_PRICING_NOT_READY) return [];
  const lines = error.details?.lines;
  if (!Array.isArray(lines)) return [];
  return lines.flatMap((entry: unknown) => {
    const line = entry as Partial<NotReadyLine> | null;
    return line && typeof line.sku === "string" && typeof line.lineNo === "number"
      ? [
          {
            lineNo: line.lineNo,
            sku: line.sku,
            cartons: typeof line.cartons === "number" ? line.cartons : 0,
            reason: typeof line.reason === "string" ? line.reason : "",
          },
        ]
      : [];
  });
}

/**
 * The send refused because some breaks or plate fees have no cost yet (ADR-0021): the BE's sentence (it counts them and
 * says who enters the cost) and each line it named, kept in the send dialog so Sales see what to ask for.
 */
export function PricingNotReadyError({ error }: { error: unknown }) {
  if (!(error instanceof ApiError) || error.code !== QUOTE_PRICING_NOT_READY) return null;
  const lines = notReadyLines(error);
  return (
    <div className="space-y-1 text-sm">
      <p className="text-ink-primary font-medium">{PL.send.notReadyTitle}</p>
      <p className="text-ink-secondary">{quoteErrorMessage(error)}</p>
      {lines.length > 0 && (
        <ul className="text-ink-primary list-disc pl-5 text-[0.8125rem]">
          {lines.map((line) => (
            <li key={`${line.lineNo}-${line.cartons}-${line.reason}`}>
              {/* A plate fee's entry is per SKU, its reason the plates' (not a missing cost of the line). */}
              {PLATE_REASONS.includes(line.reason)
                ? PL.send.plateNotReadyLine(
                    line.lineNo,
                    line.sku,
                    REASONS[line.reason] ?? PL.send.blockNotReadyOther,
                  )
                : PL.send.notReadyLine(
                    line.lineNo,
                    line.sku,
                    formatNumber(line.cartons),
                    REASONS[line.reason] ?? PL.send.blockNotReadyOther,
                  )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
