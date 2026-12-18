/**
 * Test support of the quote mock suites: since HOP-DONG-API 2026-12-18 §6.1 a quote is only drawn from a costed pricing
 * request, which the quote mock does not hold. `drawMockDraft` stands for that draw: it writes the draft through the mock
 * rules (the request's SKUs, cartons, batches, address and project; prices left to the reference, ADR-0021) and reads it
 * back through the screen's API. `editValues` is the edit form of a quote with what a test changes.
 */

import { getQuote } from "@/features/quote/api";
import { toQuoteFormValues } from "@/features/quote/form-values";

import { addressSnapshot, customerAddresses } from "./mock-quote-address-book";
import { MOCK_PROJECT_XANH } from "./mock-quote-project";
import { createQuote } from "./mock-quote-rules";
import { WF02_DEMO_CUSTOMER_ID, XANH_SKU, addDays, vnDay } from "./mock-quote-seed";
import { findMockQuote } from "./mock-quote-store";

import type { Quote, QuoteFormOutput } from "@/features/quote/types";

export interface MockDraftLine {
  sku: string;
  cartons: number;
  cartonPrice?: number;
  batchCartons?: number[];
}

export interface MockDraftInput {
  customerId?: string;
  projectId?: string;
  lines?: MockDraftLine[];
  requestedDeliveryDate?: string;
  plannedDeliveryBatches?: number;
}

/** The draw of a costed request: the draft, its address and its request, read back as the screen reads it. */
export async function drawMockDraft(input: MockDraftInput = {}): Promise<Quote> {
  const customerId = input.customerId ?? WF02_DEMO_CUSTOMER_ID;
  const quote = createQuote({
    requestId: crypto.randomUUID(),
    customerId,
    projectId: input.projectId ?? MOCK_PROJECT_XANH,
    validUntil: addDays(vnDay(), 10),
    requestedDeliveryDate: input.requestedDeliveryDate ?? addDays(vnDay(), 21),
    lines: input.lines ?? [{ sku: XANH_SKU, cartons: 60 }],
    fees: [],
  });
  const address = customerAddresses(customerId)[0];
  const stored = findMockQuote(quote.id)!;
  Object.assign(stored, {
    plannedDeliveryBatches: input.plannedDeliveryBatches ?? 1,
    deliveryAddressId: address?.addressId ?? null,
    deliveryAddress: address ? addressSnapshot(address) : null,
    pricingRequest: {
      id: crypto.randomUUID(),
      requestNumber: `YCG-${quote.quoteNumber}`,
      revisionNo: 1,
      status: "COSTED",
    },
  });
  return getQuote(quote.id);
}

/** The edit form of `quote` with the fields a test changes, unvalidated (the BE refuses what the form would stop). */
export function editValues(quote: Quote, over: Partial<QuoteFormOutput> = {}): QuoteFormOutput {
  return { ...toQuoteFormValues(quote), ...over } as QuoteFormOutput;
}
