/**
 * Payloads of the four after-sales cards (CHAT-HOP-DONG D11). The card's JSON is read with `safeParse`: a payload that
 * does not match (an older or newer backend) falls back to the card's text, never to raw codes.
 */

import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

const text = omittedOrNull(z.string());
const amount = omittedOrNull(z.number());

/** D11.1 `CANCELLATION_REQUEST`. */
export const cancellationCardPayloadSchema = z.object({
  requestId: z.string(),
  orderId: z.string(),
  orderNumber: z.string(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "EXPIRED"]),
  reasonCode: text,
  requestedAt: text,
  decidedAt: text,
  decisionNote: text,
  retainedAmount: amount,
  currency: z.string().default("VND"),
});

/** D11.2 `RETURN_REQUEST`: the order module's `ReturnStatus` (17). */
export const returnCardPayloadSchema = z.object({
  returnRequestId: z.string(),
  rmaNumber: text,
  orderId: z.string(),
  orderNumber: z.string(),
  status: z.enum([
    "REQUESTED",
    "AWAITING_RETURN",
    "RECEIVED",
    "INSPECTED",
    "SETTLEMENT_PENDING",
    "RESOLVED",
    "REJECTED",
    "CANCELLED",
    "EXPIRED",
    "CLOSED",
  ]),
  returnDeadline: text,
  lines: z
    .array(
      z.object({
        sku: z.string(),
        productName: text,
        requestedQuantity: z.number().int(),
        approvedQuantity: omittedOrNull(z.number().int()),
      }),
    )
    .default([]),
  refundedAmount: amount,
  currency: z.string().default("VND"),
  updatedAt: text,
});

/** D11.3 `DELIVERY_FAILURE` (no internal note, no carton list). */
export const deliveryFailureCardPayloadSchema = z.object({
  awaitingReceipt: omittedOrNull(z.boolean()),
  dueAt: text,
  caseId: z.string(),
  orderId: z.string(),
  orderNumber: z.string(),
  // BE (feat/chat-overhaul): the codes stay null — the ids link the shipments
  shipmentId: text,
  shipmentCode: text,
  status: z.enum(["OPEN", "REDELIVERY", "REDELIVERED", "CANCELLED"]),
  reasonCode: text,
  redeliveryMode: z.enum(["ALONE", "WITH_BATCH"]).nullish(),
  travelsWithBatchSeq: omittedOrNull(z.number().int()),
  feeGross: amount,
  currency: z.string().default("VND"),
  redeliveredShipmentId: text,
  redeliveredShipmentCode: text,
  updatedAt: text,
});

/** D11.4 `PRODUCTION_PROGRESS` (no producer, no cost: 17 BR-36). */
export const productionCardPayloadSchema = z.object({
  productionOrderId: z.string(),
  orderId: z.string(),
  orderNumber: z.string(),
  batchSeq: z.number().int(),
  stage: z.enum(["ORDERED", "SAMPLE_PENDING", "PRINTING", "PARTLY_ARRIVED", "ARRIVED", "STOPPED"]),
  expectedCompletionDate: text,
  cartonsOrdered: z.number().int().default(0),
  cartonsReceived: z.number().int().default(0),
  updatedAt: text,
});

/**
 * `SAMPLE_APPROVAL` (BE `SampleRoundCards.Card`): one entry per SKU of the print sample round, each with the customer's
 * own answer (D137). A card posted before D137 listed bare SKU strings — read those as SKUs still waiting.
 */
const sampleSkuSchema = z.union([
  z.string().transform((sku) => ({
    productionOrderLineId: null,
    sku,
    name: null,
    answer: null,
    note: null,
  })),
  z.object({
    productionOrderLineId: text,
    sku: z.string(),
    name: text,
    /** null while it waits; APPROVED or REPRINT_REQUESTED. */
    answer: text,
    /** What to change, with a reprint request. */
    note: text,
  }),
]);
export const sampleCardPayloadSchema = z.object({
  roundNo: z.number().int(),
  productionOrderCode: text,
  salesOrderId: text,
  status: text,
  skus: z.array(sampleSkuSchema).default([]),
});

export type CancellationCardPayload = z.infer<typeof cancellationCardPayloadSchema>;
export type ReturnCardPayload = z.infer<typeof returnCardPayloadSchema>;
export type DeliveryFailureCardPayload = z.infer<typeof deliveryFailureCardPayloadSchema>;
export type ProductionCardPayload = z.infer<typeof productionCardPayloadSchema>;
export type SampleCardPayload = z.infer<typeof sampleCardPayloadSchema>;
