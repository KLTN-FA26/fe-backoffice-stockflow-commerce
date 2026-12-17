/**
 * Mock routes of the price review's decisions and margins (package P2; BE `QuoteController`, B2.3). Each carries the BE's
 * `@RequiresPermission(sales-quote-price-approvals:APPROVE)` (403 otherwise — Sales never read a cost):
 * - `GET /quotes/{id}/price-review/margins` — the latest review's cost and margin per break (`mock-quote-price-margins`);
 *   409 QUOTE_PRICE_REVIEW_NOT_PENDING when the quote was never sent for review.
 * - `POST /quotes/{id}/price-approval` / `/price-rejection` — the rules in `mock-quote-price-actions.ts`.
 * Registered in the quote round block, ahead of the quote module's routes.
 */

import { QUOTE_PRICE_APPROVAL_PERMISSIONS } from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import { permissionGuard } from "./mock-permission-guard";
import { approveQuotePrice, mockActor, rejectQuotePrice } from "./mock-quote-price-actions";
import { marginsOf } from "./mock-quote-price-margins";
import { latest } from "./mock-quote-price-review";
import { MockRefusal, guarded, refuse, refuseNotFound } from "./mock-quote-refusal";
import { findMockQuote, quoteView } from "./mock-quote-store";
import { bodyOf, isUuidText, ok, pathParams, typeMismatch } from "./mock-route-utils";

import type { AxiosRequestConfig } from "axios";
import type { MockActor } from "./mock-quote-price-review";
import type { MockQuote } from "./mock-quote-store";

const APPROVE = QUOTE_PRICE_APPROVAL_PERMISSIONS.approve;

function quoteIdOf(config: AxiosRequestConfig): string {
  const id = pathParams(config).id ?? "";
  if (!isUuidText(id)) throw new MockRefusal(typeMismatch("quoteId", "UUID"));
  return id;
}

function margins(config: AxiosRequestConfig) {
  const quote = findMockQuote(quoteIdOf(config)) ?? refuseNotFound();
  const review = latest(quote);
  if (!review)
    refuse(
      409,
      "QUOTE_PRICE_REVIEW_NOT_PENDING",
      `Báo giá ${quote.quoteNumber} không ở trạng thái chờ duyệt giá.`,
    );
  return ok(marginsOf(quote, review));
}

const decision =
  (run: (id: string, body: Record<string, unknown>, actor: MockActor) => MockQuote) =>
  (config: AxiosRequestConfig) =>
    permissionGuard(APPROVE, () =>
      guarded(async (request) =>
        ok(quoteView(run(quoteIdOf(request), bodyOf(request), await mockActor()))),
      )(config),
    );

export function registerPriceReviewMockRoutes(): void {
  registerMockRoute("GET", "/quotes/:id/price-review/margins", (config) =>
    permissionGuard(APPROVE, () => guarded(margins)(config)),
  );
  registerMockRoute("POST", "/quotes/:id/price-approval", decision(approveQuotePrice));
  registerMockRoute("POST", "/quotes/:id/price-rejection", decision(rejectQuotePrice));
}
