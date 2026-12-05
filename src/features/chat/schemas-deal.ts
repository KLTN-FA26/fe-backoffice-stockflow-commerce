/**
 * Chat by deal, option A — DTOs of the API contract (`chat-deal-api.md` §2, §6): the quoted message (`replyTo`) and the
 * deal of a message, both added to every message view; and the conversation's deals (`GET .../deals`), which feed the
 * filter row and the dossier. Every field is nullish so a BE without the feature still parses (contract: nothing
 * existing changed shape).
 */

import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

/** §2 `replyTo`: what the message quotes; `excerpt` null for a card, a file without caption, a deleted message. */
export const chatReplyToSchema = z.object({
  id: z.string(),
  seq: z.number().int(),
  kind: z.string(),
  senderType: z.string(),
  senderName: omittedOrNull(z.string()),
  excerpt: omittedOrNull(z.string()),
  cardKind: omittedOrNull(z.string()),
  cardNumber: omittedOrNull(z.string()),
  deleted: z.boolean().default(false),
});

/** §2 `deal`: the deal key (or `DESIGN`, `design: true`) and its visible numbers. */
export const chatMessageDealSchema = z.object({
  key: z.string(),
  design: z.boolean().default(false),
  label: omittedOrNull(z.string()),
  quoteId: omittedOrNull(z.string()),
  quoteNumber: omittedOrNull(z.string()),
  orderId: omittedOrNull(z.string()),
  orderNumber: omittedOrNull(z.string()),
});

const documentSchema = z.object({ id: z.string(), number: z.string(), status: z.string() });

export const chatDealSchema = z.object({
  key: z.string(),
  label: omittedOrNull(z.string()),
  messageCount: z.number().int().default(0),
  lastSeq: omittedOrNull(z.number().int()),
  quote: documentSchema.nullish(),
  /** null = "Chưa lên đơn". */
  order: documentSchema.extend({ total: z.number(), currency: z.string() }).nullish(),
  contract: documentSchema.nullish(),
  /** null = no installments yet (no signed contract). */
  installments: z
    .object({
      paid: z.number().int(),
      total: z.number().int(),
      paidAmount: z.number(),
      totalAmount: z.number(),
      outstanding: z.number(),
      nextDueDate: omittedOrNull(z.string()),
      nextDueAmount: omittedOrNull(z.number()),
    })
    .nullish(),
  /** null = no order yet. */
  shipping: z
    .object({
      deliveryBatches: z.number().int().default(0),
      shipments: z
        .array(
          z.object({
            id: z.string(),
            code: z.string(),
            status: z.string(),
            deliveryBatchSeq: omittedOrNull(z.number().int()),
            handedOverAt: omittedOrNull(z.string()),
            outcomeAt: omittedOrNull(z.string()),
          }),
        )
        .default([]),
    })
    .nullish(),
  invoices: z
    .array(
      z.object({
        id: z.string(),
        code: omittedOrNull(z.string()),
        symbol: omittedOrNull(z.string()),
        invoiceNumber: omittedOrNull(z.number().int()),
        issueDate: omittedOrNull(z.string()),
        grandTotal: omittedOrNull(z.number()),
        currency: z.string().default("VND"),
        status: z.string(),
      }),
    )
    .default([]),
  /** The quote-request cards of this deal in this conversation (jump with `seq`). */
  requests: z
    .array(z.object({ requestId: z.string(), messageId: z.string(), seq: z.number().int() }))
    .default([]),
});

/** §6 `GET .../deals`: deals ordered by latest message, deals without messages last. */
export const chatDealsSchema = z.object({
  conversationId: z.string(),
  total: z.number().int().default(0),
  untagged: z.number().int().default(0),
  design: z
    .object({
      key: z.string(),
      messageCount: z.number().int().default(0),
      lastSeq: omittedOrNull(z.number().int()),
    })
    .nullish(),
  deals: z.array(chatDealSchema).default([]),
});

export type ChatReplyTo = z.infer<typeof chatReplyToSchema>;
export type ChatMessageDeal = z.infer<typeof chatMessageDealSchema>;
export type ChatDeal = z.infer<typeof chatDealSchema>;
export type ChatDeals = z.infer<typeof chatDealsSchema>;
