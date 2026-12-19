/**
 * Test support of the quote mock suites: since HOP-DONG-API 2026-12-18 §6.1 a quote is only drawn from a costed pricing
 * request. `drawMockDraft` writes the draft the way the mock's `POST /pricing-requests/{id}/quote` does
 * (`writeMockDraft`) and reads it back through the screen's API. `editValues` is the edit form of a quote with what a test changes.
 */

import { getQuote } from "@/features/quote/api";
import { toQuoteFormValues } from "@/features/quote/form-values";

import { writeMockDraft } from "./mock-quote-draw";

import type { Quote, QuoteFormOutput } from "@/features/quote/types";
import type { MockDraftInput } from "./mock-quote-draw";

export type { MockDraftInput, MockDraftLine } from "./mock-quote-draw";

/** The draw of a costed request: the draft, its address and its request, read back as the screen reads it. */
export async function drawMockDraft(input: MockDraftInput = {}): Promise<Quote> {
  return getQuote(writeMockDraft(input).id);
}

/** The edit form of `quote` with the fields a test changes, unvalidated (the BE refuses what the form would stop). */
export function editValues(quote: Quote, over: Partial<QuoteFormOutput> = {}): QuoteFormOutput {
  return { ...toQuoteFormValues(quote), ...over } as QuoteFormOutput;
}
