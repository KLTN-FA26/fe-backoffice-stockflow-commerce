import { MARGIN_POLICY_LIMITS } from "@/constants/margin-policy";

import { currentPolicy, mockBandAt, mockZone } from "./mock-cost-store";
import { findMockCustomer } from "./mock-customer-store";
import { mockQuotes, statusAt } from "./mock-quote-store";

import type { MockPolicyState } from "./mock-cost-store";

type Zone = ReturnType<typeof mockZone>;

/** The edit the preview measures (BE `ImpactCommand`, the SKU layer aside). */
export interface MockImpactEdit {
  layer: "DEFAULT" | "PRODUCT_TYPE";
  key: string | null;
  minMarkupPercent: number;
  targetMarkupPercent: number;
  suggestedPriceStep: number | null;
}

/** The policy as it would be after `edit` (BE `MarginPolicy.withCompany` / `withProductType`). */
function draftOf(now: MockPolicyState, edit: MockImpactEdit): MockPolicyState {
  const pair = {
    minMarkupPercent: edit.minMarkupPercent,
    targetMarkupPercent: edit.targetMarkupPercent,
  };
  if (edit.layer === "DEFAULT")
    return {
      ...now,
      defaults: {
        ...now.defaults,
        ...pair,
        suggestedPriceStep: edit.suggestedPriceStep ?? now.defaults.suggestedPriceStep,
      },
    };
  const typePairs = new Map(now.typePairs);
  typePairs.set(edit.key ?? "", { ...pair, version: typePairs.get(edit.key ?? "")?.version ?? 0 });
  return { ...now, typePairs };
}

/** `PriceZone.needsApproval`. */
const needsApproval = (zone: Zone) => zone === "BELOW_FLOOR" || zone === "BELOW_COST";

/**
 * BE `MarginPolicyService.impact` over the mock quotes: every tier of a DRAFT quote not waiting for a price review
 * (`DraftQuoteTiers`), its band read before and after the edit from the one mock cost store; a tier without a band on
 * either side is skipped, a quote counts once whatever its tiers, and only quotes with a tier whose zone moved are listed
 * (at most 50). Names: the mock knows the customer's, not the staff's (left out, as Jackson `non_null` would).
 */
export function mockMarginImpact(edit: MockImpactEdit) {
  const now = currentPolicy();
  const draft = draftOf(now, edit);
  const counts = { newlyBelowFloor: 0, noLongerBelowFloor: 0, newlyBelowSuggested: 0 };
  const drafts = mockQuotes()
    .filter((q) => statusAt(q) === "DRAFT" && !q.priceReviewPending)
    .filter((q) => q.lines.some((line) => line.tiers.length > 0))
    .sort((a, b) => a.quoteNumber.localeCompare(b.quoteNumber));
  const listed = drafts.flatMap((quote) => {
    const tiers = [...quote.lines]
      .sort((a, b) => a.lineNo - b.lineNo)
      .flatMap((line) =>
        line.tiers.flatMap((tier) => {
          const before = mockBandAt(line.sku, tier.minQuantity, now).band;
          const after = mockBandAt(line.sku, tier.minQuantity, draft).band;
          if (!before || !after) return [];
          const zoneBefore = mockZone(before, tier.unitPrice);
          const zoneAfter = mockZone(after, tier.unitPrice);
          if (!needsApproval(zoneBefore) && needsApproval(zoneAfter)) counts.newlyBelowFloor++;
          if (needsApproval(zoneBefore) && !needsApproval(zoneAfter)) counts.noLongerBelowFloor++;
          if (zoneBefore === "AT_OR_ABOVE_SUGGESTED" && zoneAfter !== zoneBefore)
            counts.newlyBelowSuggested++;
          if (zoneBefore === zoneAfter) return [];
          return [
            {
              sku: line.sku,
              cartons: tier.minQuantity,
              unitPrice: tier.unitPrice,
              zoneBefore,
              zoneAfter,
              floorBefore: before.floor,
              floorAfter: after.floor,
              suggestedBefore: before.suggested,
              suggestedAfter: after.suggested,
            },
          ];
        }),
      );
    if (tiers.length === 0) return [];
    const customerName = findMockCustomer(quote.customerId)?.fullName;
    return [
      {
        quoteId: quote.id,
        quoteNumber: quote.quoteNumber,
        ...(customerName ? { customerName } : {}),
        tiers,
      },
    ];
  });
  return {
    draftQuotes: drafts.length,
    tiersNewlyBelowFloor: counts.newlyBelowFloor,
    tiersNoLongerBelowFloor: counts.noLongerBelowFloor,
    tiersNewlyBelowSuggested: counts.newlyBelowSuggested,
    quotes: listed.slice(0, MARGIN_POLICY_LIMITS.impactQuotesShown),
  };
}
