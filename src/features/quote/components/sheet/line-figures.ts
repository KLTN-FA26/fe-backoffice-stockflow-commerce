import type { QuoteLine } from "@/features/quote/types";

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
