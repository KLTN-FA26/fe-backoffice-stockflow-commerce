/**
 * Mock of `POST /quotes/price-check` (BE `QuotePriceCheckController`, HOP-DONG-API 2026-12-18 §6.8): the body names the
 * pricing request and one price per line (`lineId`, `cartonPrice`); SKU and cartons are the line's, read from the quote
 * holding it. Each line is read against the band of its SKU's cost at the SKU's cartons; per carton. Nothing is saved. A SKU
 * with no cost sheet answers NO_COST (no band).
 */
import { priceCheckRequestSchema } from "@/features/quote/quote-costing-schemas";

import { mockBandAt, mockNeedsApproval, mockVerdict } from "./mock-cost-store";
import { mockPricingRequests } from "./mock-pricing-request-store";
import { mockQuotes } from "./mock-quote-store";
import { fail, ok, validationFailed } from "./mock-route-utils";

interface CheckedLine {
  lineNo: number;
  sku: string;
  cartons: number;
  unitsPerCarton: number;
}

/**
 * The lines the body names. As the BE (`PriceReferenceService.checkRequest`) a `lineId` is a line of the PRICING REQUEST -
 * what the quote form sends; a quote line's id is still read (older mock callers name those).
 */
function checkedLines(pricingRequestId: string, ids: readonly string[]): CheckedLine[] | null {
  const request = mockPricingRequests().find((row) => row.id === pricingRequestId);
  const requestLines = Array.isArray(request?.lines) ? (request.lines as unknown[]) : [];
  const ofRequest = (id: string): CheckedLine | null => {
    const line = requestLines.find(
      (item): item is Record<string, unknown> =>
        typeof item === "object" && item !== null && (item as Record<string, unknown>).id === id,
    );
    if (!line) return null;
    return {
      lineNo: Number(line.lineNo),
      sku: String(line.sku),
      cartons: Number(line.cartons),
      unitsPerCarton: Number(line.unitsPerCarton),
    };
  };
  const quote = mockQuotes().find((item) =>
    ids.every((id) => ofRequest(id) !== null || item.lines.some((line) => line.id === id)),
  );
  const lines = ids.map((id) => {
    const own = ofRequest(id);
    if (own) return own;
    const line = quote?.lines.find((item) => item.id === id);
    return line
      ? {
          lineNo: line.lineNo,
          sku: line.sku,
          cartons: line.cartons,
          unitsPerCarton: line.unitsPerCarton,
        }
      : null;
  });
  return lines.every((line): line is CheckedLine => line !== null) ? lines : null;
}

export async function mockPriceCheck(body: unknown) {
  const parsed = priceCheckRequestSchema.safeParse(body);
  if (!parsed.success) return validationFailed("lines", "Dòng kiểm giá chưa hợp lệ.");
  const lines = checkedLines(
    parsed.data.pricingRequestId,
    parsed.data.lines.map((input) => input.lineId),
  );
  if (!lines) return fail(404, "PRICING_REQUEST_NOT_FOUND", "Không tìm thấy yêu cầu giá");
  const request = mockPricingRequests().find((row) => row.id === parsed.data.pricingRequestId);
  const quote = mockQuotes().find(
    (item) => item.pricingRequest?.id === parsed.data.pricingRequestId,
  );
  const customerId =
    typeof request?.customerId === "string" ? request.customerId : (quote?.customerId ?? "");
  const skuCartons = new Map<string, number>();
  for (const line of lines)
    skuCartons.set(line.sku, (skuCartons.get(line.sku) ?? 0) + line.cartons);
  const tiers = parsed.data.lines.map((input, index) => {
    const line = lines[index] as CheckedLine;
    const reading = mockBandAt(line.sku, skuCartons.get(line.sku) ?? line.cartons);
    const unitPrice = input.cartonPrice === null ? null : input.cartonPrice / line.unitsPerCarton;
    return {
      lineNo: line.lineNo,
      sku: line.sku,
      cartons: line.cartons,
      floorCartonPrice: reading.band ? reading.band.floor * line.unitsPerCarton : null,
      suggestedCartonPrice: reading.band ? reading.band.suggested * line.unitsPerCarton : null,
      costValidUntil: reading.band?.costValidUntil ?? null,
      verdict: mockVerdict(reading, unitPrice),
    };
  });
  return ok({
    customerId,
    needsApproval: tiers.some((tier) => mockNeedsApproval(tier.verdict)),
    ready: tiers.every((tier) => tier.floorCartonPrice !== null),
    tiers,
  });
}

/**
 * BE `QuoteFloorCheck.measuredAt`: the charged break (largest start not above the SKU's cartons) is read at the SKU's
 * cartons; every other break at its own start.
 */
export function measuredAt(starts: readonly number[], start: number, skuCartons: number): number {
  const charged = starts
    .filter((item) => item <= skuCartons)
    .reduce<number | null>((max, item) => (max === null || item > max ? item : max), null);
  return charged !== null && charged === start ? skuCartons : start;
}
