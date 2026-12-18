/** The confirm screen's starting point (HOP-DONG-API 18/12 §2.4). */

import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

import { pricingRequestSourceSchema } from "./schemas";

/** `GET /pricing-requests/prefill` (§2.4) — what the confirm screen starts with. */
export const pricingRequestDraftSchema = z.object({
  source: pricingRequestSourceSchema,
  customerId: z.string(),
  customerName: z.string(),
  projectId: omittedOrNull(z.string()),
  projectName: omittedOrNull(z.string()),
  sourceQuoteRequestId: omittedOrNull(z.string()),
  requotedFromQuoteId: omittedOrNull(z.string()),
  requotedFromOrderId: omittedOrNull(z.string()),
  amendsOrderId: omittedOrNull(z.string()),
  batchCount: z.number().int(),
  requestedDeliveryDate: omittedOrNull(z.string()),
  deliveryDates: z.array(z.string()),
  deliveryAddressId: omittedOrNull(z.string()),
  lines: z.array(
    z.object({
      sku: z.string(),
      designId: omittedOrNull(z.string()),
      designName: omittedOrNull(z.string()),
      productName: omittedOrNull(z.string()),
      unitsPerCarton: z.number().int(),
      cartons: z.number().int(),
      batchCartons: z.array(z.number().int()),
      moq: omittedOrNull(z.number().int()),
      amendsOrderLineId: omittedOrNull(z.string()),
    }),
  ),
  customerNote: omittedOrNull(z.string()),
  warnings: z.array(z.string()),
});
