/** Types of the pricing request feature — inferred from the schemas, never written by hand. */

import type { z } from "zod";

import type { pricingRequestDraftSchema } from "./draft-schemas";
import type { deliveryAddressSchema } from "./ref-schemas";
import type {
  drawnQuoteSchema,
  pricingRequestCountsSchema,
  pricingRequestLineSchema,
  pricingRequestRowSchema,
  pricingRequestSchema,
} from "./schemas";

export type {
  PricingRequestAction,
  PricingRequestSource,
  PricingRequestStatus,
  PricingRequestStep,
} from "@/constants/quote-costing";

export type PricingRequestRow = z.infer<typeof pricingRequestRowSchema>;
export type PricingRequest = z.infer<typeof pricingRequestSchema>;
export type PricingRequestLine = z.infer<typeof pricingRequestLineSchema>;
export type PricingRequestCounts = z.infer<typeof pricingRequestCountsSchema>;
export type PricingRequestDraft = z.infer<typeof pricingRequestDraftSchema>;
export type DeliveryAddress = z.infer<typeof deliveryAddressSchema>;
export type DrawnQuote = z.infer<typeof drawnQuoteSchema>;
