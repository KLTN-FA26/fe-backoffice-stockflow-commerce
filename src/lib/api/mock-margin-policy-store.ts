import { currentActor } from "./mock-routes-fulfillment-store";

import type {
  MarginChange,
  MarginDefaults,
  ProductTypePolicy,
} from "@/features/margin-policy/types";

/**
 * In-memory margin policy of the mock BE. Seeds as the BE migrations do: `V20270420000100` (the company row: 10 / 30 %,
 * step 1, 30 days, 7 days, 08:00, 8 h, 8 h) and `V20270410000200` (six print product types, id = md5 of
 * 'print-product-type:' || code). No type has a pair and nothing is logged until someone saves.
 */
const TYPES: Omit<ProductTypePolicy, "pair">[] = [
  ["be66c150-1c99-c5f0-4725-f57fe87acd62", "CUP_PAPER_WHITE", "Ly giấy trắng", "CUP"],
  ["c0cce390-38e6-47f9-7af3-a71286ae80d2", "CUP_KRAFT", "Ly giấy kraft", "CUP"],
  ["a4280ab1-b689-176c-99a8-d17344c849d6", "CUP_PET", "Ly nhựa PET", "CUP"],
  ["e291dadd-b41c-a222-d85c-2bce40a1d00d", "CUP_PP", "Ly nhựa PP", "CUP"],
  ["27fcaad6-9d91-b8c7-0b5a-9d3952f2a43b", "BAG_KRAFT_BROWN", "Túi kraft nâu", "BAG"],
  ["342a6904-32c5-21ff-c421-4299f892f3e3", "BAG_KRAFT_WHITE", "Túi kraft trắng", "BAG"],
].map(([printProductTypeId = "", code = "", name = "", shape]) => ({
  printProductTypeId,
  code,
  name,
  shape: shape === "BAG" ? ("BAG" as const) : ("CUP" as const),
  status: "ACTIVE" as const,
}));

function seed() {
  const defaults: MarginDefaults = {
    minMarkupPercent: 10,
    targetMarkupPercent: 30,
    suggestedPriceStep: 1,
    costValidityDays: 30,
    costExpiryNoticeDays: 7,
    costDigestTime: "08:00",
    costRequestDueHours: 8,
    priceReviewDueHours: 8,
    version: 0,
    updatedBy: null,
    updatedByName: null,
    updatedAt: null,
  };
  return {
    defaults,
    types: TYPES,
    pairs: new Map<string, NonNullable<ProductTypePolicy["pair"]>>(),
    changes: [] as MarginChange[],
  };
}

export let marginMock = seed();

export function resetMarginMockStore(): void {
  marginMock = seed();
}

export const marginPolicyView = () => ({
  defaults: marginMock.defaults,
  productTypes: marginMock.types.map((t) => ({
    ...t,
    pair: marginMock.pairs.get(t.printProductTypeId) ?? null,
  })),
});

/** One row of `margin_policy_change`, newest first, by the signed-in user. */
export async function logMarginChange(
  values: Partial<MarginChange> & Pick<MarginChange, "layer" | "field">,
) {
  const { useAuthStore } = await import("@/lib/auth/auth-store");
  const actor = await currentActor();
  marginMock.changes.unshift({
    id: crypto.randomUUID(),
    printProductTypeId: null,
    printProductTypeName: null,
    costSheetId: null,
    sku: null,
    minCartons: null,
    minBefore: null,
    targetBefore: null,
    minAfter: null,
    targetAfter: null,
    valueBefore: null,
    valueAfter: null,
    note: null,
    changedBy: actor.userId,
    changedByName: useAuthStore.getState().user?.fullName ?? null,
    changedAt: new Date().toISOString(),
    ...values,
  });
}
