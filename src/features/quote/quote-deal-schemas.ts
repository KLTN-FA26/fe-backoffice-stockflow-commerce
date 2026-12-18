/**
 * A quote drawn from a costed pricing request (HOP-DONG-API 2026-12-18 §6.7): the request it stands on (with a newer
 * revision waiting to be taken, §6.3) and the indicative amount of each delivery batch ("dự kiến" - the payment plan is
 * the contract's). The request's status is read as a plain string: its enum belongs to the pricing request screens.
 */

import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

/** `QuoteResponse.pricingRequest`: null on old quotes and on the customer's copy. */
export const quotePricingRequestSchema = z.object({
  id: z.string(),
  requestNumber: z.string(),
  revisionNo: z.number().int(),
  status: z.string(),
  pendingRevision: omittedOrNull(
    z.object({ id: z.string(), revisionNo: z.number().int(), status: z.string() }),
  ),
});

/** One line of a batch: its cartons in that batch and their amount (null while the line is unpriced). */
export const quoteBatchAmountLineSchema = z.object({
  lineNo: z.number().int(),
  sku: z.string(),
  cartons: z.number().int(),
  cartonPrice: omittedOrNull(z.number()),
  amount: omittedOrNull(z.number()),
});

/** `QuoteResponse.batchAmounts[]`: goods, surcharge and plate fees of one batch (plate fees all in batch 1). */
export const quoteBatchAmountSchema = z.object({
  batchNo: z.number().int(),
  deliveryDate: omittedOrNull(z.string()),
  cartons: z.number().int(),
  units: z.number().int(),
  goods: z.number(),
  surcharge: z.number(),
  plateFees: z.number(),
  tax: z.number(),
  total: z.number(),
  lines: z.array(quoteBatchAmountLineSchema).default([]),
});

export const quoteDealFields = {
  pricingRequest: omittedOrNull(quotePricingRequestSchema),
  /** Empty while a line is unpriced. */
  batchAmounts: z.array(quoteBatchAmountSchema).default([]),
  /** True for a quote drawn from a request: lines, cartons and batches are read only. */
  batchesFixed: z.boolean().default(false),
};

/** `POST /pricing-requests/{id}/quote` (§6.1). */
export const drawQuoteBodySchema = z.object({ validUntil: z.string().optional() }).strict();

/** `POST /quotes/{quoteId}/pricing-request` (§6.3): take a newer COSTED revision of the same request. */
export const rebaseQuoteBodySchema = z
  .object({ version: z.number().int(), pricingRequestId: z.string().min(1) })
  .strict();
