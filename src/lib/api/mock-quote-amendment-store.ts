/**
 * Mock của gộp vào báo giá và báo giá bổ sung (flow audit 2026-12-03 §4, §6; BE `QuoteMergeService`,
 * `QuoteService.openSupplement`, `Quotes.SupplementView`, `DesignProjectQuoteRequestResponse.Merge`) — trạng thái giữ cạnh
 * store báo giá. Seed không có yêu cầu gộp hay báo giá bổ sung: test tạo bằng `addMockMergeAsk` / mở qua route.
 */

import { findWf02Order } from "./mock-contract-orders";
import { findMockQuote, priceFor } from "./mock-quote-store";

import type { Wf02OrderLine } from "./mock-contract-orders";
import type { MockQuote } from "./mock-quote-store";
import type { QuoteMergeOnExisting, QuoteMergeState } from "@/constants/quote-amendments";

export interface MockMergeAskLine {
  designId: string;
  designName: string;
  customerSku: string | null;
  cartons: number;
  onExisting?: QuoteMergeOnExisting | null;
}

export interface MockMergeAsk {
  requestId: string;
  quoteId: string;
  state: QuoteMergeState;
  requestedAt: string;
  deliveryAddressId?: string | null;
  deliveryAddressLabel?: string | null;
  desiredDeliveryDate?: string | null;
  lines: MockMergeAskLine[];
  mergedIntoQuoteId?: string | null;
  declineReason?: string | null;
  decidedAt?: string | null;
}

/** Báo giá bổ sung: đơn nó sửa như lúc mở, dòng báo giá nào tiếp nối dòng đơn nào (theo SKU), dòng đơn bỏ. */
export interface MockSupplementState {
  baseQuoteId: string;
  amendsOrderId: string;
  supplementNo: number;
  before: Wf02OrderLine[];
  orderTotalBefore: number;
  shippingFeeBefore: number | null;
  amends: Record<string, string>;
  removed: string[];
}

export interface MockAmendment {
  supplementQuoteId: string;
  quoteNumber: string;
  contractRevision: number | null;
  totalBefore: number;
  totalAfter: number;
  appliedAt: string;
}

let merges: MockMergeAsk[] = [];
let supplements = new Map<string, MockSupplementState>();
let amendments = new Map<string, MockAmendment[]>();

export function resetQuoteAmendmentMockStore(): void {
  merges = [];
  supplements = new Map();
  amendments = new Map();
}

/** Thêm một yêu cầu gộp (test / demo): như khách vừa gửi từ storefront. */
export function addMockMergeAsk(ask: Omit<MockMergeAsk, "state"> & { state?: QuoteMergeState }) {
  const added: MockMergeAsk = { state: "PENDING", ...ask };
  merges = [...merges.filter((item) => item.requestId !== ask.requestId), added];
  return added;
}

export const findMergeAsk = (requestId: string) =>
  merges.find((ask) => ask.requestId === requestId.toLowerCase());

export const appliedAmendmentsOf = (baseQuoteId: string) => amendments.get(baseQuoteId) ?? [];

export const supplementOf = (quoteId: string) => supplements.get(quoteId);
export const recordSupplement = (quoteId: string, state: MockSupplementState) =>
  void supplements.set(quoteId, state);
export const supplementIds = () => [...supplements.keys()];

export function recordAmendment(baseQuoteId: string, amendment: MockAmendment): void {
  amendments.set(baseQuoteId, [...(amendments.get(baseQuoteId) ?? []), amendment]);
}

/** BE `DesignProjectQuoteRequestResponse.merge` của một yêu cầu; null với yêu cầu thường. */
export function mergeOfRequest(requestId: string, quoteNumberOf: (id: string) => string | null) {
  const ask = findMergeAsk(requestId);
  if (!ask) return null;
  return {
    quoteId: ask.quoteId,
    quoteNumber: quoteNumberOf(ask.quoteId),
    state: ask.state,
    ...(ask.mergedIntoQuoteId
      ? {
          mergedIntoQuoteId: ask.mergedIntoQuoteId,
          mergedIntoQuoteNumber: quoteNumberOf(ask.mergedIntoQuoteId),
        }
      : {}),
    ...(ask.declineReason ? { declineReason: ask.declineReason } : {}),
    ...(ask.decidedAt ? { decidedAt: ask.decidedAt } : {}),
  };
}

/** Vai trò từng dòng báo giá bổ sung — như BE `SupplementRules.changes`. */
function supplementLines(quote: MockQuote, state: MockSupplementState) {
  return quote.lines.map((line) => {
    const orderLineId = state.amends[line.sku] ?? null;
    const before = state.before.find((item) => item.lineId === orderLineId);
    const changed =
      !!before &&
      (before.cartons !== line.cartons || priceFor(line, line.cartons) !== before.unitPrice);
    return {
      lineId: line.id,
      sku: line.sku,
      role: !before ? "ADD" : changed ? "CHANGE" : "KEEP",
      orderLineId,
      cartonsBefore: before?.cartons ?? null,
      unitPriceBefore: before?.unitPrice ?? null,
    };
  });
}

/** Dòng báo giá bổ sung thay đổi gì không (BE `SupplementRules.requireChanges`). */
export function supplementChanges(quote: MockQuote, state: MockSupplementState): boolean {
  return (
    state.removed.length > 0 || supplementLines(quote, state).some((line) => line.role !== "KEEP")
  );
}

/** Merge asks still PENDING on a quote. */
export const pendingMockMergeAsks = () => merges.filter((ask) => ask.state === "PENDING");

export const pendingMergeAskCount = (quoteId: string): number =>
  merges.filter((ask) => ask.quoteId === quoteId && ask.state === "PENDING").length;

/**
 * BE `QuoteService.mergeAsksWaitingOn`: the asks that stop a quote being sent or its prices approved (409
 * `QUOTE_MERGE_ASK_PENDING`, owner decision 2026-12-04 Q7) — on the quote, and on a supplement's base quote, where the
 * customer asked. `QuoteResponse.pendingMergeAskCount`.
 */
export function mergeAsksWaitingOn(quoteId: string): number {
  const base = supplements.get(quoteId)?.baseQuoteId;
  return pendingMergeAskCount(quoteId) + (base ? pendingMergeAskCount(base) : 0);
}

/** BE `QuoteResponse.pendingMergeAsks` + `supplement` (Jackson `non_null`: không có thì bỏ `supplement`). */
export function quoteAmendmentView(quote: MockQuote) {
  const pendingMergeAsks = merges
    .filter((ask) => ask.quoteId === quote.id && ask.state === "PENDING")
    .map((ask) => ({
      requestId: ask.requestId,
      requestedAt: ask.requestedAt,
      deliveryAddressId: ask.deliveryAddressId ?? null,
      deliveryAddressLabel: ask.deliveryAddressLabel ?? null,
      desiredDeliveryDate: ask.desiredDeliveryDate ?? null,
      lines: ask.lines.map((line) => {
        const onQuote = quote.lines.find((item) => item.sku === line.customerSku);
        return {
          ...line,
          onExisting: onQuote ? (line.onExisting ?? "ADD") : null,
          cartonsOnQuoteNow: onQuote?.cartons ?? null,
        };
      }),
    }));
  const state = supplements.get(quote.id);
  const applied = amendments.get(quote.id) ?? [];
  const supplement = state
    ? {
        kind: "SUPPLEMENT",
        baseQuoteId: state.baseQuoteId,
        amendsOrderId: state.amendsOrderId,
        amendsOrderNumber: findWf02Order(state.amendsOrderId)?.orderNumber ?? null,
        baseQuoteNumber: findMockQuote(state.baseQuoteId)?.quoteNumber ?? null,
        supplementNo: state.supplementNo,
        lines: supplementLines(quote, state),
        removals: state.removed.flatMap((id) => {
          const before = state.before.find((line) => line.lineId === id);
          return before
            ? [
                {
                  orderLineId: id,
                  sku: before.sku,
                  cartonsBefore: before.cartons,
                  unitPriceBefore: before.unitPrice,
                  plateFeeRemoved: false,
                },
              ]
            : [];
        }),
        orderTotalBefore: state.orderTotalBefore,
        shippingFeeBefore: state.shippingFeeBefore,
        amendments: [],
      }
    : applied.length > 0
      ? { kind: "STANDARD", lines: [], removals: [], amendments: applied }
      : null;
  return {
    pendingMergeAsks,
    baseQuotePendingMergeAsks: state
      ? merges
          .filter((ask) => ask.quoteId === state.baseQuoteId && ask.state === "PENDING")
          .map((ask) => ({
            requestId: ask.requestId,
            baseQuoteId: state.baseQuoteId,
            baseQuoteNumber: findMockQuote(state.baseQuoteId)?.quoteNumber ?? "",
            baseQuoteVersion: findMockQuote(state.baseQuoteId)?.version ?? 0,
            requestedAt: ask.requestedAt,
            deliveryAddressId: ask.deliveryAddressId ?? null,
            deliveryAddressLabel: ask.deliveryAddressLabel ?? null,
            desiredDeliveryDate: ask.desiredDeliveryDate ?? null,
            lines: ask.lines.map((line) => {
              const current = quote.lines.find((item) => item.sku === line.customerSku);
              return {
                ...line,
                onExisting: current ? (line.onExisting ?? "ADD") : null,
                cartonsOnQuoteNow: current?.cartons ?? null,
              };
            }),
          }))
      : [],
    ...(supplement ? { supplement } : {}),
    pendingMergeAskCount: mergeAsksWaitingOn(quote.id),
  };
}
