/** Phần việc khuôn trên báo giá: ghép kiểm phí khuôn (`priceCheck.plateFees`) với dòng phí, và lượt duyệt giá. */

import type { PlateWorkFacts } from "@/lib/domain/plate-work";
import type { PlateFeeCheck, PriceReviewMarginPlateFee, Quote, QuoteFee } from "./types";

const keyOf = (sku: string | null | undefined) => sku?.trim().toUpperCase() ?? "";

/** The makings of a price review's plate fee as the shared `PlateWork` reads them (their amount is called `cost`). */
export const marginPlateWork = (
  fee: Pick<PriceReviewMarginPlateFee, "makings">,
): PlateWorkFacts => ({
  decision: "REQUIRED",
  reason: null,
  methodCode: null,
  methodName: null,
  totalPlates: null,
  keepUntil: null,
  makings: fee.makings.map(({ cost, ...making }) => ({ ...making, amount: cost })),
});

/** The plate check of a fee line; null for another kind of fee, or a SKU the check does not name. */
export function plateCheckOf(
  quote: Pick<Quote, "priceCheck">,
  fee: QuoteFee,
): PlateFeeCheck | null {
  if (fee.kind !== "PLATE_FEE") return null;
  return quote.priceCheck?.plateFees.find((check) => keyOf(check.sku) === keyOf(fee.sku)) ?? null;
}

/**
 * What a plate fee of the form will be saved as: the amount typed, else the plate floor when the fee is due (BE
 * `QuoteService.fees` fills a REQUIRED fee left blank with it). Null: nothing typed and nothing due.
 */
export function plateFeeAmount(
  typed: string | undefined,
  check: Pick<PlateFeeCheck, "decision" | "floorAmount"> | undefined,
): number | null {
  if (typed?.trim()) return /^\d+$/.test(typed.trim()) ? Number(typed) : null;
  return check?.decision === "REQUIRED" ? (check.floorAmount ?? null) : null;
}

/** SKUs whose plates are said but charged nothing on this quote: reused, or still waiting for a price or a decision. */
export function plateChecksWithoutFee(quote: Pick<Quote, "priceCheck" | "fees">): PlateFeeCheck[] {
  const charged = new Set(
    quote.fees.filter((fee) => fee.kind === "PLATE_FEE").map((fee) => keyOf(fee.sku)),
  );
  return (quote.priceCheck?.plateFees ?? []).filter((check) => !charged.has(keyOf(check.sku)));
}
