/** Types of the pricing request feature — inferred from the schemas, never written by hand. */

import type { z } from "zod";

import type { pricingRequestDraftSchema } from "./draft-schemas";
import type { deliveryAddressSchema, routeSchema, routeVersionSchema } from "./ref-schemas";
import type {
  routeChangeSchema,
  routingLineSchema,
  routingProducerSchema,
  routingViewSchema,
  routingWarehouseSchema,
} from "./routing-schemas";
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
  RouteChangeStatus,
} from "@/constants/quote-costing";

export type PricingRequestRow = z.infer<typeof pricingRequestRowSchema>;
export type PricingRequest = z.infer<typeof pricingRequestSchema>;
export type PricingRequestLine = z.infer<typeof pricingRequestLineSchema>;
export type PricingRequestCounts = z.infer<typeof pricingRequestCountsSchema>;
export type PricingRequestDraft = z.infer<typeof pricingRequestDraftSchema>;
export type DeliveryAddress = z.infer<typeof deliveryAddressSchema>;
export type Route = z.infer<typeof routeSchema>;
export type RouteVersion = z.infer<typeof routeVersionSchema>;
export type RoutingView = z.infer<typeof routingViewSchema>;
export type RoutingLine = z.infer<typeof routingLineSchema>;
export type RoutingProducer = z.infer<typeof routingProducerSchema>;
export type RoutingWarehouse = z.infer<typeof routingWarehouseSchema>;
export type RouteChange = z.infer<typeof routeChangeSchema>;
export type DrawnQuote = z.infer<typeof drawnQuoteSchema>;
