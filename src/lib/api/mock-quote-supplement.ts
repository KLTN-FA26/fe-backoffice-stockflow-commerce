/**
 * Mock báo giá bổ sung (flow audit 2026-12-03 §6; BE `QuoteService.openSupplement`, `supplementOffer`, `SupplementRules`).
 * Báo giá bổ sung chứa CẢ đơn sau khi đổi: dòng giữ / đổi trỏ dòng đơn (`amendsOrderLineId`), dòng thêm là SKU mới của dự
 * án, dòng đơn bỏ ở `removedOrderLineIds`. Khách chấp nhận → áp vào đơn (đơn nháp đổi dòng, báo giá gốc ghi một lần sửa).
 */

import { QUOTE_AMENDMENT_ERROR_MESSAGES as M } from "@/constants/labels-quote-amendment";
import { QUOTE_LIVE_STATUSES } from "@/constants/quote-amendments";

import { contractEsignState } from "./mock-contract-esign";
import { findWf02Order, orderTotal } from "./mock-contract-orders";
import { liveContractOf } from "./mock-contract-store";
import {
  findMergeAsk,
  recordAmendment,
  recordSupplement,
  supplementChanges,
  supplementIds,
  supplementOf,
} from "./mock-quote-amendment-store";
import { refuse, refuseNotFound } from "./mock-quote-refusal";
import { editQuote } from "./mock-quote-rules";
import { addDays, vnDay, WF02_USERS } from "./mock-quote-seed";
import { findMockQuote, mockQuotes, priceFor, statusAt } from "./mock-quote-store";
import { isUuidText, text } from "./mock-route-utils";

import type { Wf02Order } from "./mock-contract-orders";
import type { MockQuote, MockQuoteLine } from "./mock-quote-store";

const find = (id: string) => findMockQuote(id.toLowerCase()) ?? refuseNotFound();
const isLive = (quote: MockQuote) =>
  (QUOTE_LIVE_STATUSES as readonly string[]).includes(statusAt(quote));

/** Báo giá bổ sung còn sống của báo giá gốc. */
export function liveSupplementOf(baseQuoteId: string): MockQuote | undefined {
  return supplementIds()
    .filter((id) => supplementOf(id)?.baseQuoteId === baseQuoteId)
    .map((id) => findMockQuote(id))
    .find((quote): quote is MockQuote => !!quote && isLive(quote));
}

/** Báo giá bổ sung còn sống đang sửa đơn `orderId` (BE `QuoteRows.liveSupplementOf`). */
export const liveSupplementOfOrder = (orderId: string) =>
  supplementIds()
    .filter((id) => supplementOf(id)?.amendsOrderId === orderId)
    .map((id) => findMockQuote(id))
    .find((quote): quote is MockQuote => !!quote && isLive(quote));

/** BE `SupplementRules.refusal`, cùng thứ tự kiểm. */
function refusalOf(order: Wf02Order): string | null {
  if (order.status === "CANCELLED") return "ORDER_CANCELLED";
  const contract = liveContractOf(order.orderId)?.status ?? null;
  if (contract === "CUSTOMER_SIGNED") return "CONTRACT_CUSTOMER_SIGNED";
  if (contract && !["DRAFT", "SENT"].includes(contract)) return "CONTRACT_SIGNED";
  return ["DRAFT", "PENDING_CONTRACT"].includes(order.status) ? null : "ORDER_NOT_DRAFT";
}

const notAllowed = (reason: string): never =>
  refuse(409, "QUOTE_SUPPLEMENT_NOT_ALLOWED", M.QUOTE_SUPPLEMENT_NOT_ALLOWED, [], { reason });

const keepLine = (line: Wf02Order["lines"][number], lineNo: number): MockQuoteLine => ({
  id: crypto.randomUUID(),
  lineNo,
  sku: line.sku,
  cartons: line.cartons,
  unitsPerCarton: line.unitsPerCarton,
  tiers: [{ minQuantity: 1, unitPrice: line.unitPrice }],
  cartonPrice: null,
  taxClass: null,
  taxRate: line.taxRate,
  acceptedCartons: null,
  acceptedUnitPrice: null,
});

/** `POST /quotes/{baseQuoteId}/supplements` {requestId, validUntil?}: mở, hoặc trả báo giá bổ sung đang mở. */
export function openMockSupplement(
  baseId: string,
  body: Record<string, unknown>,
): { quote: MockQuote; created: boolean } {
  const requestId = text(body.requestId).toLowerCase();
  if (!isUuidText(requestId))
    refuse(400, "VALIDATION_FAILED", "Dữ liệu chưa hợp lệ", [
      { field: "requestId", message: "Cần mã yêu cầu.", code: "NotNull" },
    ]);
  const earlier = mockQuotes().find((q) => q.requestId === requestId && supplementOf(q.id));
  if (earlier) return { quote: earlier, created: false };
  let base = find(baseId);
  const asSupplement = supplementOf(base.id);
  if (asSupplement) base = find(asSupplement.baseQuoteId);
  if (!base.projectId) refuse(409, "QUOTE_LEGACY_NO_MERGE", M.QUOTE_LEGACY_NO_MERGE);
  const order = base.convertedOrderId ? findWf02Order(base.convertedOrderId) : undefined;
  if (base.status !== "CONVERTED" || !order) return notAllowed("QUOTE_NOT_CONVERTED");
  const reason = refusalOf(order);
  if (reason) notAllowed(reason);
  const live = liveSupplementOf(base.id);
  if (live) return { quote: live, created: false };
  const supplementNo =
    supplementIds().filter((id) => supplementOf(id)?.baseQuoteId === base.id).length + 1;
  const now = new Date().toISOString();
  const quote: MockQuote = {
    ...structuredClone(base),
    id: crypto.randomUUID(),
    quoteNumber: `${base.quoteNumber}-BS${supplementNo}`,
    requestId,
    status: "DRAFT",
    revision: 1,
    validUntil: text(body.validUntil) || `${addDays(vnDay(), 14)}T16:59:59Z`,
    lines: order.lines.map((line, index) => keepLine(line, index + 1)),
    fees: [],
    sentAt: null,
    sentBy: null,
    respondedAt: null,
    respondedBy: null,
    customerFeedback: null,
    cancellationReason: null,
    convertedOrderId: null,
    convertedAt: null,
    history: [],
    createdAt: now,
    createdBy: WF02_USERS.sales,
    version: 0,
    priceReviewPending: false,
    priceReviews: [],
    revisionCause: null,
    revisionNote: null,
  };
  mockQuotes().push(quote);
  recordSupplement(quote.id, {
    baseQuoteId: base.id,
    amendsOrderId: order.orderId,
    supplementNo,
    before: structuredClone(order.lines),
    orderTotalBefore: orderTotal(order),
    shippingFeeBefore: null,
    amends: Object.fromEntries(order.lines.map((line) => [line.sku, line.lineId])),
    removed: [],
  });
  return { quote, created: true };
}

const lineInvalid = (field: string, reason: string): never =>
  refuse(
    400,
    "QUOTE_SUPPLEMENT_LINE_INVALID",
    M.QUOTE_SUPPLEMENT_LINE_INVALID,
    [{ field, message: reason, code: reason }],
    { reason },
  );

/** `PUT /quotes/{id}` của báo giá bổ sung: kiểm `amendsOrderLineId` / `removedOrderLineIds` như `SupplementRules.plan`. */
export function editMockSupplement(id: string, body: Record<string, unknown>): MockQuote {
  const state = supplementOf(id.toLowerCase());
  if (!state) return editQuote(id, body);
  const raw = Array.isArray(body.lines) ? (body.lines as Record<string, unknown>[]) : [];
  const removed = (Array.isArray(body.removedOrderLineIds) ? body.removedOrderLineIds : []).map(
    (value) => text(value).toLowerCase(),
  );
  removed.forEach((value, i) => {
    if (!state.before.some((line) => line.lineId === value))
      lineInvalid(`removedOrderLineIds[${i}]`, "NOT_ON_ORDER");
  });
  const amends: Record<string, string> = {};
  const named = raw.map((line, i) => {
    const sku = text(line.sku).toUpperCase();
    const target = text(line.amendsOrderLineId).toLowerCase();
    const field = `lines[${i}].amendsOrderLineId`;
    if (!target) {
      if (state.before.some((item) => item.sku === sku && !removed.includes(item.lineId)))
        lineInvalid(field, "USE_CHANGE");
      return line;
    }
    const before = state.before.find((item) => item.lineId === target);
    if (!before) return lineInvalid(field, "NOT_ON_ORDER");
    if (removed.includes(target)) lineInvalid(field, "CHANGE_AND_REMOVE");
    if (before.sku !== sku || Object.values(amends).includes(target))
      lineInvalid(field, "SKU_OF_OTHER_LINE");
    amends[sku] = target;
    return line;
  });
  // Dòng đơn không nêu và không bỏ thì giữ nguyên (BE `supplementOffer`).
  const kept = state.before
    .filter(
      (line) => !removed.includes(line.lineId) && !Object.values(amends).includes(line.lineId),
    )
    .map((line) => {
      amends[line.sku] = line.lineId;
      return {
        sku: line.sku,
        cartons: line.cartons,
        tiers: [{ minQuantity: 1, unitPrice: line.unitPrice }],
      };
    });
  const lines = [...kept, ...named];
  if (lines.length === 0)
    refuse(409, "QUOTE_SUPPLEMENT_EMPTIES_ORDER", M.QUOTE_SUPPLEMENT_EMPTIES_ORDER);
  const saved = editQuote(id, { ...body, lines });
  state.amends = amends;
  state.removed = removed;
  return saved;
}

/** Gửi báo giá bổ sung không thay đổi gì → 400 `QUOTE_SUPPLEMENT_EMPTY` (BE `SupplementRules.requireChanges`). */
export function requireSupplementChanges(id: string): void {
  const state = supplementOf(id.toLowerCase());
  if (state && !supplementChanges(find(id), state))
    refuse(400, "QUOTE_SUPPLEMENT_EMPTY", M.QUOTE_SUPPLEMENT_EMPTY);
}

/** Báo giá bổ sung không tạo đơn: nó tự áp vào đơn khi khách chấp nhận. */
export function requireNotSupplement(id: string): void {
  if (supplementOf(id.toLowerCase()))
    refuse(409, "QUOTE_SUPPLEMENT_NOT_CONVERTIBLE", M.QUOTE_SUPPLEMENT_NOT_CONVERTIBLE);
}

/** Khách chấp nhận báo giá bổ sung → dòng của đơn theo báo giá, báo giá gốc ghi một lần sửa, báo giá bổ sung CONVERTED. */
export function applyAcceptedSupplement(quote: MockQuote): void {
  const state = supplementOf(quote.id);
  const order = state ? findWf02Order(state.amendsOrderId) : undefined;
  if (!state || !order || quote.status !== "ACCEPTED") return;
  const totalBefore = orderTotal(order);
  order.lines = quote.lines.map((line) => {
    const cartons = line.acceptedCartons ?? line.cartons;
    return {
      lineId: state.amends[line.sku] ?? crypto.randomUUID(),
      sku: line.sku,
      cartons,
      unitsPerCarton: line.unitsPerCarton,
      quantity: cartons * line.unitsPerCarton,
      unitPrice: line.acceptedUnitPrice ?? priceFor(line, cartons) ?? 0,
      taxRate: line.taxRate,
      requestedDeliveryDate: null,
    };
  });
  const contract = liveContractOf(order.orderId);
  if (contract) {
    const esign = contractEsignState(contract);
    esign.contentStaleSince = new Date().toISOString();
    if (contract.status === "SENT") {
      const revision = esign.revisions.find((r) => r.revision === esign.revision);
      if (revision) {
        revision.changeCause = "SUPPLEMENT";
        revision.supplementNumber = quote.quoteNumber;
      }
      esign.revision += 1;
      contract.status = "DRAFT";
      order.status = "DRAFT";
    }
    contract.version += 1;
  }
  quote.status = "CONVERTED";
  quote.convertedOrderId = order.orderId;
  quote.convertedAt = new Date().toISOString();
  quote.version += 1;
  recordAmendment(state.baseQuoteId, {
    supplementQuoteId: quote.id,
    quoteNumber: quote.quoteNumber,
    contractRevision: contract ? contractEsignState(contract).revision : null,
    totalBefore,
    totalAfter: orderTotal(order),
    appliedAt: quote.convertedAt,
  });
}

/** Hợp đồng của đơn có báo giá bổ sung đang mở → 409 `CONTRACT_SUPPLEMENT_OPEN` (BE `requireNoOpenSupplement`). */
export function requireNoOpenSupplement(orderId: string): void {
  const open = liveSupplementOfOrder(orderId);
  if (open)
    refuse(409, "CONTRACT_SUPPLEMENT_OPEN", M.CONTRACT_SUPPLEMENT_OPEN, [], {
      quoteNumber: open.quoteNumber,
    });
}

export { findMergeAsk };
