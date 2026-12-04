import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

/** OrderSupplementViews, shared at the order and contract boundaries. */
export const openOrderSupplementSchema = z.object({
  quoteId: z.string(),
  quoteNumber: z.string(),
  status: z.string(),
  visibleToCustomer: z.boolean(),
});
/**
 * The contract's own view of it (BE `SalesContracts.OpenSupplement`) carries no status: the contract only needs to know one
 * is open. Its status is read from the order's view, where the back-office branches on DRAFT.
 */
export const contractOpenSupplementSchema = z.object({
  quoteId: z.string(),
  quoteNumber: z.string(),
  visibleToCustomer: z.boolean(),
});
/**
 * `totalBefore` / `totalAfter` are money: BE omits them for a reader without `payment-installments:READ`
 * (`OrderResponse.withoutMoney`), so they are optional here and the row shows no "before → after".
 */
export const orderAmendmentSchema = z.object({
  supplementQuoteId: z.string(),
  supplementNumber: z.string(),
  appliedAt: z.string(),
  totalBefore: omittedOrNull(z.number()),
  totalAfter: omittedOrNull(z.number()),
  contractRevision: omittedOrNull(z.number().int()),
});
