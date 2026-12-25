/** Pure readings for a pricing request's own page: the document it came from, what its progress strip says. */

import {
  PRICING_REQUEST_DETAIL_LABELS as D,
  PRICING_REQUEST_LABELS as L,
} from "@/constants/labels-pricing-request";
import { formatDateTime } from "@/lib/format";

import { holderOf, stripPosition } from "./selectors";

import type { PricingRequest } from "./types";

type SourceRefs = Pick<
  PricingRequest,
  | "sourceQuoteRequestId"
  | "requotedFromQuoteId"
  | "requotedFromQuoteNumber"
  | "requotedFromOrderId"
  | "requotedFromOrderNumber"
  | "amendsOrderId"
  | "amendsOrderNumber"
>;

/** A customer's quote request has no number of its own: the source's name is what opens it. */
export type SourceDocument =
  { kind: "quoteRequest"; id: string } | { kind: "quote" | "order"; id: string; number: string };

/** The one document the request was confirmed from (BE `PricingRequest.requireSourceShape`); a reorder has none. */
export function sourceDocument(request: SourceRefs): SourceDocument | null {
  if (request.sourceQuoteRequestId)
    return { kind: "quoteRequest", id: request.sourceQuoteRequestId };
  if (request.requotedFromQuoteId && request.requotedFromQuoteNumber)
    return {
      kind: "quote",
      id: request.requotedFromQuoteId,
      number: request.requotedFromQuoteNumber,
    };
  const id = request.requotedFromOrderId ?? request.amendsOrderId;
  const number = request.requotedFromOrderNumber ?? request.amendsOrderNumber;
  return id && number ? { kind: "order", id, number } : null;
}

/** By when the step now waited for must end; a request sent back, costed or ended waits on nobody's clock. */
function waitedUntil(request: PricingRequest): string | null {
  if (request.status === "AWAITING_ROUTE") return request.routeDueAt;
  return request.status === "AWAITING_COST" ? request.costDueAt : null;
}

/**
 * The progress strip: where it stands (`stripPosition`), when each step ended and, on the step now waited for, who holds it
 * and by when. The frame below repeats none of it.
 */
export function stripView(request: PricingRequest) {
  const position = stripPosition(request);
  const until = waitedUntil(request);
  const waiting = until ? D.waitsFor(holderOf(request.status), formatDateTime(until)) : null;
  const ended = [request.feasibility?.confirmedAt, request.costed?.at];
  return {
    current: position.current,
    endTone: position.endTone,
    notes: ended.map((at, index) =>
      at ? formatDateTime(at) : index === position.current ? waiting : null,
    ),
    alert:
      position.alert ??
      (until && request.overdue ? { index: position.current, text: L.overdue } : undefined),
  };
}
