/**
 * "Báo giá lại" (BE `QuoteRequoteController`, `POST /quotes/requotes`, `sales-quotes:CREATE`; B3.1, BR-Q23) for the quote
 * and the order screens. Lives in `lib/` (as `quote-supplements.ts`) so `features/order` and `features/quote` share it
 * without importing each other. The answer is parsed only as far as the action reads it, field for field from BE
 * `RequoteResponse`; the full shape (`requoteResponseSchema`) stays the quote feature's, and a contract test parses one
 * BE answer with both.
 */

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { SHARED_QUERY_ROOTS } from "@/constants";
import { REQUOTE_REFUSALS } from "@/constants/quote-costing";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { createMutation } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { omittedOrNull } from "@/lib/validation/primitives";

import type { RequoteRefusal } from "@/constants/quote-costing";

export const REQUOTE_API_PATH = "/quotes/requotes";
/** BE `ErrorCode.REQUOTE_SOURCE_INVALID` (409), `details.reason` one of `RequoteService.Refusal`. */
export const REQUOTE_SOURCE_INVALID = "REQUOTE_SOURCE_INVALID";

/** What is drawn up again: exactly one of an accepted / converted quote or an order not cancelled (BE `RequoteRequest`). */
export type RequoteSource = { kind: "quote"; quoteId: string } | { kind: "order"; orderId: string };

const requoteOutcomeSchema = z.object({
  quote: z.object({ id: z.string(), quoteNumber: z.string() }),
  /** BE `RequoteResponse.OpenedCostRequest`: SKUs left unpriced, a cost request opened for their cartons. */
  openedCostRequests: z
    .array(
      z.object({
        id: z.string(),
        sku: z.string(),
        cartons: z.array(z.number().int()).default([]),
        dueAt: omittedOrNull(z.string()),
        status: z.string(),
      }),
    )
    .default([]),
  /** BE `RequoteResponse.BelowFloorLine`: last time's price kept, now below the floor (per piece, VND). */
  belowFloorLines: z
    .array(
      z.object({
        lineNo: z.number().int(),
        sku: z.string(),
        cartons: z.number().int(),
        unitPrice: omittedOrNull(z.number()),
        floorUnitPrice: omittedOrNull(z.number()),
        suggestedUnitPrice: omittedOrNull(z.number()),
      }),
    )
    .default([]),
  /** The request id had drawn the draft already: nothing was opened this time. */
  replayed: z.boolean().default(false),
});
export type RequoteOutcome = z.infer<typeof requoteOutcomeSchema>;

export interface RequoteInput {
  source: RequoteSource;
  requestId: string;
  /** The customer the screen shows: a source of another customer is refused (OTHER_CUSTOMER). */
  customerId?: string | null;
}

/** The request body the BE takes (`RequoteRequest`): no field the BE does not read. */
export function requoteBody(input: RequoteInput) {
  return {
    ...(input.source.kind === "quote"
      ? { fromQuoteId: input.source.quoteId }
      : { fromOrderId: input.source.orderId }),
    requestId: input.requestId,
    ...(input.customerId ? { customerId: input.customerId } : {}),
  };
}

export async function requote(input: RequoteInput): Promise<RequoteOutcome> {
  const { data } = await api.post<unknown>(REQUOTE_API_PATH, requoteBody(input));
  return requoteOutcomeSchema.parse(data);
}

const useRequoteMutation = createMutation(requote, {
  // The new draft shows on every quote list; nothing of the source changes (it is only read).
  invalidate: [QUERY_ROOTS.quotes],
  showErrorToast: false,
});

/**
 * One request id per screen: pressing again after a lost answer gets the same draft back (`replayed`), and a refusal
 * writes nothing, so the same id may be sent again (BE `RequoteService.requote`).
 */
export function useRequoteAction() {
  const [requestId] = useState(() => crypto.randomUUID());
  const mutation = useRequoteMutation();
  return {
    ...mutation,
    run: (
      source: RequoteSource,
      customerId: string | null | undefined,
      onDone: (outcome: RequoteOutcome) => void,
    ) => mutation.mutate({ source, requestId, customerId }, { onSuccess: onDone }),
  };
}

export interface RequoteRefusalInfo {
  reason: RequoteRefusal | null;
  /** SKU_INACTIVE: the SKUs no longer sold (`details.skus`). */
  skus: string[];
}

/** The BE's refusal of the source (409 REQUOTE_SOURCE_INVALID), or null for any other error. */
export function requoteRefusalOf(error: unknown): RequoteRefusalInfo | null {
  if (!(error instanceof ApiError) || error.code !== REQUOTE_SOURCE_INVALID) return null;
  const reason = error.details?.reason;
  const skus = error.details?.skus;
  return {
    reason: (REQUOTE_REFUSALS as readonly unknown[]).includes(reason)
      ? (reason as RequoteRefusal)
      : null,
    skus: Array.isArray(skus) ? skus.filter((s): s is string => typeof s === "string") : [],
  };
}

const orderNumberSchema = z.object({ orderNumber: z.string() });

export const requoteSourceKeys = {
  orderNumber: (orderId: string) =>
    [SHARED_QUERY_ROOTS.salesOrders, "order-number", orderId] as const,
};

/**
 * The number of the order a draft was drawn up again from (`requotedFrom.orderId`), from `GET /orders/{id}`
 * (`sales-orders:READ`) - the quote screen does not import `features/order`. `enabled` false without that permission.
 */
export function useOrderNumber(orderId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: requoteSourceKeys.orderNumber(orderId ?? ""),
    queryFn: async ({ signal }) => {
      const { data } = await api.get<unknown>(`/orders/${encodeURIComponent(orderId ?? "")}`, {
        signal,
      });
      return orderNumberSchema.parse(data).orderNumber;
    },
    enabled: enabled && !!orderId,
    ...QUERY_TIMES.list,
  });
}
