import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

import { chatMessageSchema } from "./schemas-conversation";

const text = z.string().nullish();
export const requestMergeSchema = z.object({
  state: z.string(),
  quoteId: omittedOrNull(z.string()),
  quoteNumber: text,
  intoQuoteNumber: text,
  declineReason: text,
});
export const requestOutcomeSchema = z.object({
  merge: requestMergeSchema.nullish(),
  outcome: text,
  /** What answered the request, when the reader may see it: the quote, or the pricing request it was confirmed into. */
  quoteId: text,
  pricingRequestNumber: text,
});
const cardLocationSchema = z
  .object({ conversationId: z.string(), messageId: z.string(), seq: z.number() })
  .nullish();
const documentSchema = z.object({ id: z.string(), number: z.string(), status: z.string() });
export const projectDossierSchema = z.object({
  project: z.object({ id: z.string(), name: z.string(), status: z.string() }),
  requests: z.array(
    z.object({
      ...requestOutcomeSchema.shape,
      id: z.string(),
      status: z.string(),
      deliveryAddressLabel: text,
      lineCount: z.number().int(),
      approvedCount: z.number().int(),
      card: cardLocationSchema,
      /** The quote drawn from the request (outcome QUOTED), when the reader may see it (audit round 2 C4). */
      quoteId: text,
      quoteNumber: text,
    }),
  ),
  quotes: z.array(
    z.object({
      quote: documentSchema.extend({
        kind: z.string(),
        baseNumber: text,
        revision: z.number().int(),
        revising: z.boolean(),
        validUntil: text,
        sentAt: text,
        deliveryAddressLabel: text,
        /** The request the quote answered (`QuotesFromRequests.requestKeyOf`); any other value for one drawn by hand. */
        requestKey: text,
        /** While revising: CUSTOMER_CHANGES or SALES_WITHDRAWN (Sales took it back, audit round 2 C10). */
        revisionCause: text,
        /** Sales' reason when they took it back, which the customer reads. */
        revisionNote: text,
      }),
      card: cardLocationSchema,
    }),
  ),
  orders: z.array(
    documentSchema.extend({
      total: z.number(),
      currency: z.string(),
      quoteNumber: text,
      contract: z
        .object({
          contract: documentSchema.extend({
            revision: z.number().int(),
            signBy: text,
            sentAt: text,
          }),
          card: cardLocationSchema,
        })
        .nullish(),
      amendments: z.array(z.object({ supplementNumber: z.string(), appliedAt: z.string() })),
    }),
  ),
});
export const movedMessageSchema = z.object({
  conversationId: z.string(),
  copy: chatMessageSchema,
  replayed: z.boolean(),
});
export type ProjectDossier = z.infer<typeof projectDossierSchema>;
