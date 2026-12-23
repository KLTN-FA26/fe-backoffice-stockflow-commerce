import { SKU } from "./quote-ds02";

/**
 * QT-20261218-9708 seen live on the real backend: every tier fine (AT_OR_ABOVE_SUGGESTED), yet `ready` false because the
 * plate fee of a retired set nobody decided to make again cannot be charged (`plateFees[0].decision` NOT_READY).
 */
export const RETIRED_NO_REMAKE_COST_CHECK = {
  needsApproval: false,
  ready: false,
  snapshot: false,
  lines: [
    {
      lineNo: 1,
      sku: SKU,
      cartons: 20,
      needsApproval: false,
      tiers: [
        {
          minQuantity: 1,
          unitPrice: 5000,
          floorUnitPrice: 4000,
          suggestedUnitPrice: 4500,
          verdict: "AT_OR_ABOVE_SUGGESTED",
          needsApproval: false,
        },
      ],
    },
  ],
  plateFees: [
    {
      sku: SKU,
      decision: "NOT_READY",
      reason: "PLATE_REMAKE_COST_MISSING",
      amount: 2_500_000,
      verdict: null,
      needsApproval: false,
      cause: "BACKFILL",
      plateStatus: "RETIRED",
    },
  ],
};
