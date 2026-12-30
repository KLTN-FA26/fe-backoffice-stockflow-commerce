import { PRICE_CHECK_NOT_READY_VERDICTS } from "@/constants/quote-costing";

import type { PriceCheckLine, QuoteLine } from "@/features/quote/types";

/** What a line reads: the figures the customer accepted once there are any, else the proposed ones (all the BE's). */
export function lineFigures(line: QuoteLine) {
  const accepted = line.acceptedCartons != null;
  const unitPrice = accepted ? line.acceptedUnitPrice : line.proposedUnitPrice;
  const cartonPrice =
    (accepted ? line.acceptedCartonPrice : line.cartonPrice) ??
    (unitPrice != null && line.unitsPerCarton ? unitPrice * line.unitsPerCarton : null);
  return {
    cartons: accepted ? line.acceptedCartons : line.cartons,
    units: accepted ? (line.acceptedUnits ?? line.units) : line.units,
    unitPrice,
    cartonPrice,
    total: accepted ? line.acceptedLineTotal : line.proposedLineTotal,
    tax: accepted ? line.acceptedTax : line.proposedTax,
  };
}

export type GoodsVerdict = "ok" | "needsApproval" | (typeof PRICE_CHECK_NOT_READY_VERDICTS)[number];

/** What the price check says of a line. A line without a cost passes no band, so it never reads as one that does. */
export function goodsVerdict(line: PriceCheckLine): GoodsVerdict {
  const unmeasured = PRICE_CHECK_NOT_READY_VERDICTS.find((verdict) =>
    line.tiers.some((tier) => tier.verdict === verdict),
  );
  return unmeasured ?? (line.needsApproval ? "needsApproval" : "ok");
}
