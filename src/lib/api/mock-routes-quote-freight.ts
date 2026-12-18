/**
 * The quote's shipping estimate endpoints are gone (HOP-DONG-API 2026-12-18 §6.8; owner decision 18/12/2026: no shipping
 * fee line, freight is in the accountant's cost). Registers nothing; kept until the WF-02 route list stops calling it.
 */
export function registerQuoteFreightMockRoutes(): void {}
