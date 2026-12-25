/** Cost sheets and the costing of a pricing request — types inferred from the schemas only. */

import type { ReactNode } from "react";
import type { z } from "zod";
import type { costComparisonDtoSchema } from "./comparison-schemas";
import type {
  costingFactsLineSchema,
  costingFactsSchema,
  costingQueueSchema,
  pricingCostsSchema,
} from "./pricing-schemas";
import type {
  bandDtoSchema,
  breakDtoSchema,
  copyCandidateDtoSchema,
  costSheetDtoSchema,
  costSheetStateSchema,
  expiringSheetDtoSchema,
  historyEntryDtoSchema,
  marginLayerSchema,
  overrideDtoSchema,
  plainBreakDtoSchema,
  printProductTypeOptionSchema,
} from "./schemas";

export type CostSheet = z.infer<typeof costSheetDtoSchema>;
export type CostSheetState = z.infer<typeof costSheetStateSchema>;
export type CostBreakView = z.infer<typeof breakDtoSchema>;
export type CostBand = z.infer<typeof bandDtoSchema>;
export type MarginLayer = z.infer<typeof marginLayerSchema>;
export type MarginOverride = z.infer<typeof overrideDtoSchema>;
export type CostSheetHistoryEntry = z.infer<typeof historyEntryDtoSchema>;
export type PlainCostBreak = z.infer<typeof plainBreakDtoSchema>;
export type ExpiringSheet = z.infer<typeof expiringSheetDtoSchema>;
export type CopyCandidate = z.infer<typeof copyCandidateDtoSchema>;
export type PrintProductTypeOption = z.infer<typeof printProductTypeOptionSchema>;
export type CostComparison = z.infer<typeof costComparisonDtoSchema>;

export type CostingFacts = z.infer<typeof costingFactsSchema>;
export type CostingFactsLine = z.infer<typeof costingFactsLineSchema>;
export type CostingQueue = z.infer<typeof costingQueueSchema>;
export type PricingCosts = z.infer<typeof pricingCostsSchema>;

/**
 * The customer history card on the cost sheet detail (survey C6): the SKU's customer and the SKU. The composing page
 * fills it from `features/customer-history`; the card gates itself on `sales-customer-history:READ`.
 */
export type CostSheetCustomerHistorySlot = (props: {
  customerId: string;
  skus: readonly string[];
}) => ReactNode;
