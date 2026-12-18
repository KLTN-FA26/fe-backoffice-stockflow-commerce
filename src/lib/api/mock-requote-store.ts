/**
 * Mock of "Báo giá lại" (BE `RequoteService`, B3.1, BR-Q23): the source each requoted draft names (`requotedFrom`, read
 * by `priceReviewView`) and the request ids already used (a retry answers the same draft, `replayed`).
 */

export interface MockRequotedFrom {
  quoteId: string | null;
  orderId: string | null;
}

let requotedFrom = new Map<string, MockRequotedFrom>();
let byRequestId = new Map<string, { quoteId: string; from: MockRequotedFrom }>();

export function resetRequoteMockStore(): void {
  requotedFrom = new Map();
  byRequestId = new Map();
}

/** BE `Quotes.RequotedFromView` of a quote: null on a quote not drawn up again. */
export const requotedFromOf = (quoteId: string): MockRequotedFrom | null =>
  requotedFrom.get(quoteId) ?? null;

export const requoteOfRequest = (requestId: string) => byRequestId.get(requestId);

export function recordRequote(requestId: string, quoteId: string, from: MockRequotedFrom): void {
  requotedFrom.set(quoteId, from);
  byRequestId.set(requestId, { quoteId, from });
}
