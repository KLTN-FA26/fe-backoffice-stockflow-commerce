/**
 * Mock gộp yêu cầu của khách vào báo giá (flow audit 2026-12-03 §4; BE `QuoteMergeService.absorb` / `decline`).
 * Báo giá đã thành đơn nhận phần thêm vào báo giá bổ sung của đơn (mở nếu chưa có); báo giá đã gửi về lại nháp, bản +1.
 */

import { QUOTE_AMENDMENT_ERROR_MESSAGES as M } from "@/constants/labels-quote-amendment";
import { QUOTE_MERGE_DECLINE_REASON_MAX } from "@/constants/quote-amendments";

import { findMergeAsk, supplementOf } from "./mock-quote-amendment-store";
import { refuse, refuseInvalid, refuseNotFound, VALIDATION_MESSAGE } from "./mock-quote-refusal";
import { quoteGuards } from "./mock-quote-rules";
import { findMockQuote, statusAt } from "./mock-quote-store";
import { wf02Sku } from "./mock-quote-seed";
import { openMockSupplement } from "./mock-quote-supplement";
import { text } from "./mock-route-utils";

import type { MockMergeAsk } from "./mock-quote-amendment-store";
import type { MockQuote } from "./mock-quote-store";

function pendingAsk(quoteId: string, requestId: string): MockMergeAsk {
  const ask = findMergeAsk(requestId);
  if (!ask || ask.quoteId !== quoteId.toLowerCase()) return refuseNotFound();
  return ask;
}

const targetInvalid = (reason: string): never =>
  refuse(409, "QUOTE_MERGE_TARGET_INVALID", M.QUOTE_MERGE_TARGET_INVALID, [], { reason });

/** Báo giá nhận phần thêm: chính nó (nháp / đã gửi) hoặc báo giá bổ sung của đơn nó đã thành. */
function targetOf(quote: MockQuote, requestId: string): MockQuote {
  if (!quote.projectId) refuse(409, "QUOTE_LEGACY_NO_MERGE", M.QUOTE_LEGACY_NO_MERGE);
  if (supplementOf(quote.id)) targetInvalid("SUPPLEMENT");
  const status = statusAt(quote);
  if (status === "ACCEPTED") refuse(409, "QUOTE_MERGE_CONVERT_FIRST", M.QUOTE_MERGE_CONVERT_FIRST);
  if (status === "EXPIRED" || status === "CANCELLED") targetInvalid(status);
  if (status === "CONVERTED") return openMockSupplement(quote.id, { requestId }).quote;
  return quote;
}

function addLines(target: MockQuote, ask: MockMergeAsk): void {
  for (const asked of ask.lines) {
    const sku = (asked.customerSku ?? "").toUpperCase();
    const existing = target.lines.find((line) => line.sku === sku);
    if (existing) {
      existing.cartons =
        asked.onExisting === "REPLACE" ? asked.cartons : existing.cartons + asked.cartons;
      continue;
    }
    target.lines.push({
      id: crypto.randomUUID(),
      lineNo: target.lines.length + 1,
      sku,
      cartons: asked.cartons,
      unitsPerCarton: wf02Sku(sku)?.unitsPerCarton ?? 1,
      tiers: [],
      cartonPrice: null,
      taxClass: wf02Sku(sku)?.taxClass ?? null,
      taxRate: null,
      acceptedCartons: null,
      acceptedUnitPrice: null,
    });
  }
}

/** `POST /quotes/{quoteId}/merge-asks/{requestId}/absorption` {version} → báo giá nhận phần thêm. */
export function absorbMergeAsk(quoteId: string, requestId: string, body: Record<string, unknown>) {
  const ask = pendingAsk(quoteId, requestId);
  if (ask.state === "ABSORBED" && ask.mergedIntoQuoteId)
    return findMockQuote(ask.mergedIntoQuoteId) ?? refuseNotFound();
  if (ask.state !== "PENDING")
    refuse(409, "QUOTE_MERGE_ASK_NOT_PENDING", M.QUOTE_MERGE_ASK_NOT_PENDING);
  const quote = quoteGuards.find(quoteId.toLowerCase());
  const errors: Parameters<typeof quoteGuards.readVersion>[1] = [];
  const version = quoteGuards.readVersion(body, errors);
  quoteGuards.requireNoErrors(errors);
  quoteGuards.requireVersion(quote, version);
  const target = targetOf(quote, ask.requestId);
  addLines(target, ask);
  if (target.status === "SENT" || target.status === "CHANGES_REQUESTED") {
    target.status = "DRAFT";
    target.revision += 1;
  }
  target.version += 1;
  Object.assign(ask, {
    state: "ABSORBED",
    mergedIntoQuoteId: target.id,
    decidedAt: new Date().toISOString(),
  });
  return target;
}

/** `POST /quotes/{quoteId}/merge-asks/{requestId}/decline` {reason ≤ 500}. */
export function declineMergeAsk(quoteId: string, requestId: string, body: Record<string, unknown>) {
  const ask = pendingAsk(quoteId, requestId);
  const reason = text(body.reason);
  if (!reason || reason.length > QUOTE_MERGE_DECLINE_REASON_MAX)
    refuseInvalid(VALIDATION_MESSAGE, [
      { field: "reason", message: "Cần lý do (tối đa 500 ký tự).", code: "Size" },
    ]);
  if (ask.state !== "PENDING")
    refuse(409, "QUOTE_MERGE_ASK_NOT_PENDING", M.QUOTE_MERGE_ASK_NOT_PENDING);
  Object.assign(ask, {
    state: "DECLINED",
    declineReason: reason,
    decidedAt: new Date().toISOString(),
  });
  return quoteGuards.find(quoteId.toLowerCase());
}
