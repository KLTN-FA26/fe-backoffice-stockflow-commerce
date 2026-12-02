/**
 * Chat — the customer beside the conversation (`ChatCustomerOverview`, S16; CHAT-HOP-DONG D13): profile, recent
 * documents, open installments, and the receivable standing computed by the BE.
 */

import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

export const customerDocumentSchema = z.object({
  id: z.string(),
  number: omittedOrNull(z.string()),
  status: omittedOrNull(z.string()),
  amount: omittedOrNull(z.number()),
  currency: omittedOrNull(z.string()),
  createdAt: omittedOrNull(z.string()),
});

/** D13 `receivable`: one aggregate over ALL open installments and fee items (15 §4.3) — never summed on the client. */
export const receivableSchema = z.object({
  outstanding: z.number(),
  overdue: z.number().default(0),
  currency: z.string().default("VND"),
  openCount: z.number().int().default(0),
});

export const chatCustomerOverviewSchema = z.object({
  customerId: z.string(),
  code: omittedOrNull(z.string()),
  name: omittedOrNull(z.string()),
  email: omittedOrNull(z.string()),
  phone: omittedOrNull(z.string()),
  status: omittedOrNull(z.string()),
  // D13 (all nullish: §7 order 2)
  taxCode: z.string().nullish(),
  contactName: z.string().nullish(),
  receivable: receivableSchema.nullish(),
  openOrders: z.array(customerDocumentSchema).nullish(),
  orders: z.array(customerDocumentSchema).default([]),
  quotes: z.array(customerDocumentSchema).default([]),
  contracts: z.array(customerDocumentSchema).default([]),
  productionOrders: z.array(customerDocumentSchema).default([]),
  /** Bản thiết kế của khách (`ChatCustomerOverview.designs`): gắn vào hội thoại được (S13). */
  designs: z
    .array(
      z.object({
        id: z.string(),
        name: omittedOrNull(z.string()),
        status: omittedOrNull(z.string()),
      }),
    )
    .default([]),
  /** Đợt còn nợ — `id` là thứ S18 (thẻ chuyển khoản) nhận. */
  installments: z
    .array(
      z.object({
        id: z.string(),
        contractNumber: omittedOrNull(z.string()),
        orderNumber: omittedOrNull(z.string()),
        seq: z.number().int(),
        name: z.string(),
        amount: z.number(),
        paidAmount: z.number().default(0),
        /** BE-6: phần đã giảm và số còn phải thu (amount − paidAmount − reducedAmount). */
        reducedAmount: z.number().nullish(),
        outstanding: z.number().nullish(),
        currency: z.string().default("VND"),
        dueDate: omittedOrNull(z.string()),
        status: z.string(),
        overdue: z.boolean().default(false),
      }),
    )
    .default([]),
});

export type ChatCustomerOverview = z.infer<typeof chatCustomerOverviewSchema>;
export type ChatReceivable = z.infer<typeof receivableSchema>;
export type CustomerDocument = z.infer<typeof customerDocumentSchema>;
