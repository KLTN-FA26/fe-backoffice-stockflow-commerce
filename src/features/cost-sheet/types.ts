/** Cost sheets and cost requests — types inferred from the schemas only. */

import type { ReactNode } from "react";
import type { z } from "zod";
import type {
  costComparisonDtoSchema,
  costRequestDtoSchema,
  costRequestSourceDtoSchema,
  costRequestStatusSchema,
  quoteRequestEntryDtoSchema,
  sheetSummaryDtoSchema,
} from "./request-schemas";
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

export type CostRequest = z.infer<typeof costRequestDtoSchema>;
export type CostRequestStatus = z.infer<typeof costRequestStatusSchema>;
export type CostRequestSource = z.infer<typeof costRequestSourceDtoSchema>;
export type SheetSummary = z.infer<typeof sheetSummaryDtoSchema>;
export type QuoteRequestEntry = z.infer<typeof quoteRequestEntryDtoSchema>;
export type CostComparison = z.infer<typeof costComparisonDtoSchema>;

/**
 * The customer history card on the cost sheet detail (survey C6): the SKU's customer and the SKU. The composing page
 * fills it from `features/customer-history`; the card gates itself on `sales-customer-history:READ`.
 */
export type CostSheetCustomerHistorySlot = (props: {
  customerId: string;
  skus: readonly string[];
}) => ReactNode;
