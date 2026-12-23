/**
 * The plate work of a SKU in the mock (BE `PlateWork`, contract 23/12 §3.4), read from the mock's plate sets the way
 * `PlateFeeRule` decides: a set not made yet is a making the customer pays (waiting while it has no price), a usable one is
 * reused, an expired or retired one waits for the coordinator's remake. A SKU with no set has none.
 */

import { mockPlateSets } from "./mock-plate-set-store";
import { MOCK_PRINT_METHODS } from "./mock-print-methods";

import type { PlateFeeReason, PlateSetCause, PriceCheckVerdict } from "@/constants/quote-costing";
import type { PlateWorkFacts } from "@/lib/domain/plate-work";
import type { MockPlateSet } from "./mock-plate-set-store";
import type { MockQuote } from "./mock-quote-store";

const REASONS: Partial<Record<string, PlateFeeReason>> = {
  PER_RUN: "PER_RUN",
  REMAKE_EXPIRED: "REMAKE",
  REMAKE_WORN: "REMAKE",
  REMAKE_WORKSHOP: "REMAKE",
};

const mockPlateSetOf = (sku: string): MockPlateSet | null => {
  const sets = mockPlateSets().filter((set) => set.skus.some((item) => item.sku === sku));
  return sets.find((set) => set.status !== "RETIRED") ?? sets[0] ?? null;
};

export function mockPlateWork(sku: string): PlateWorkFacts | null {
  const set = mockPlateSetOf(sku);
  if (!set) return null;
  const facts = {
    methodCode: set.methodCode,
    methodName: MOCK_PRINT_METHODS.find((method) => method.code === set.methodCode)?.name ?? null,
    totalPlates: set.plateCount,
    keepUntil: null,
    makings: [],
  };
  const making = set.status === "NOT_MADE" || set.plateReuse === "PER_RUN";
  if (making && set.status !== "RETIRED")
    return {
      ...facts,
      decision: set.cost === null ? "NOT_READY" : "REQUIRED",
      reason: set.cost === null ? "PLATE_COST_MISSING" : (REASONS[set.cause] ?? "FIRST_MAKING"),
      makings: [
        {
          plateSetId: set.id,
          cause: set.cause as PlateSetCause,
          plateCount: set.plateCount,
          unitPrice: set.unitPrice,
          amount: set.cost,
        },
      ],
    };
  if (set.status === "RETIRED" || set.expired)
    return { ...facts, decision: "NOT_READY", reason: "PLATE_REMAKE_COST_MISSING" };
  return { ...facts, decision: "REFUSED", reason: "USABLE_SET", keepUntil: set.keepUntil };
}

/**
 * BE `QuoteResponse.PlateFeeCheck` of each SKU with a plate set: the floor is what the plates cost, a fee under it needs
 * approval. A sent quote keeps the fees it charges only, without the reason (`QuoteService` reads its fee lines).
 */
export function plateFeesOf(quote: MockQuote) {
  const sent = quote.status !== "DRAFT";
  return [...new Set(quote.lines.map((line) => line.sku))].flatMap((sku) => {
    const work = mockPlateWork(sku);
    if (!work || (sent && work.decision !== "REQUIRED")) return [];
    const floorAmount = work.decision === "REQUIRED" ? (work.makings[0]?.amount ?? null) : null;
    const amount =
      quote.fees.find((fee) => fee.kind === "PLATE_FEE" && fee.sku === sku)?.amount ?? null;
    const verdict: PriceCheckVerdict | null =
      floorAmount === null || amount === null
        ? null
        : amount < floorAmount
          ? "BELOW_FLOOR"
          : "AT_OR_ABOVE_SUGGESTED";
    return [
      {
        ...work,
        sku,
        reason: sent ? null : work.reason,
        floorAmount,
        prefillAmount: floorAmount,
        amount,
        verdict,
        needsApproval: verdict === "BELOW_FLOOR",
        cause: work.makings[0]?.cause ?? null,
        plateStatus: mockPlateSetOf(sku)?.status ?? null,
      },
    ];
  });
}
