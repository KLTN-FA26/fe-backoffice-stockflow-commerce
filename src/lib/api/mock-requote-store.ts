/**
 * Mock of "Báo giá lại" (B3.1, BR-Q23): the source each requoted draft names (`requotedFrom`, read by `priceReviewView`).
 * Since 18/12 a requote is a pricing request of source REQUOTE; the draft drawn from it records its source here.
 */

export interface MockRequotedFrom {
  quoteId: string | null;
  orderId: string | null;
}

let requotedFrom = new Map<string, MockRequotedFrom>();

export function resetRequoteMockStore(): void {
  requotedFrom = new Map();
}

/** BE `Quotes.RequotedFromView` of a quote: null on a quote not drawn up again. */
export const requotedFromOf = (quoteId: string): MockRequotedFrom | null =>
  requotedFrom.get(quoteId) ?? null;

export function recordRequote(quoteId: string, from: MockRequotedFrom): void {
  requotedFrom.set(quoteId, from);
}
