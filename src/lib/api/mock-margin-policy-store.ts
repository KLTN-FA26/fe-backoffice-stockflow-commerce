import { currentPolicy, MOCK_CUP_PAPER_WHITE, resetMockCosts } from "./mock-cost-store";
import { currentActor } from "./mock-routes-fulfillment-store";

import type { MarginChange, ProductTypePolicy } from "@/features/margin-policy/types";

/**
 * The print product types of the mock BE, as seed `V20270410000200` has them (id = md5 of 'print-product-type:' || code),
 * and the margin policy's history. Nothing is logged until someone saves.
 */
const TYPES: Omit<ProductTypePolicy, "pair">[] = [
  [MOCK_CUP_PAPER_WHITE, "CUP_PAPER_WHITE", "Ly giấy trắng", "CUP"],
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

/** The history of the mock policy; the policy itself lives in `mock-cost-store.ts`, which every band reads. */
export const marginMock = { types: TYPES, changes: [] as MarginChange[] };

/** Back to the seed (tests): the policy and the sheets with `resetMockCosts`, the history here. */
export function resetMarginMockStore(): void {
  resetMockCosts();
  marginMock.changes = [];
}

export const marginPolicyView = () => {
  const policy = currentPolicy();
  return {
    defaults: policy.defaults,
    productTypes: marginMock.types.map((t) => ({
      ...t,
      pair: policy.typePairs.get(t.printProductTypeId) ?? null,
    })),
  };
};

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
