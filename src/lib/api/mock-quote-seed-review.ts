/**
 * Báo giá seed chờ Quản lý kinh doanh duyệt giá (vòng kiểm 3, "chưa kiểm được trong mock"): một nháp của Trà Sữa Mây,
 * một bậc dưới giá sàn và một bậc dưới giá vốn (14 BR-10, BR-Q15), Sale demo đã gửi duyệt hôm qua. Ô "Báo giá chờ duyệt
 * giá" của trang chủ QLKD và tab duyệt giá của báo giá có việc để làm. Chỉ có ở mock: seed BE không có báo giá chờ duyệt.
 */

import { measureNow } from "./mock-quote-price-margins";
import { priceCheckOf } from "./mock-quote-price-review";
import {
  addDays,
  instantFromNow,
  taxRateOn,
  TSM_SKU,
  vnDay,
  WF02_TSM_CUSTOMER_ID,
  WF02_USERS,
} from "./mock-quote-seed";

import type { MockQuote } from "./mock-quote-store";

export const PRICE_REVIEW_SEED_QUOTE_ID = "3b0d2f6e-5c1a-4f7e-9a2b-8c4d6e1f0a94";

export function priceReviewSeedQuote(terms: string): MockQuote {
  const created = instantFromNow(-26);
  const submitted = instantFromNow(-24);
  const quote: MockQuote = {
    id: PRICE_REVIEW_SEED_QUOTE_ID,
    quoteNumber: "QT-20261203-9004",
    requestId: "5e8f1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5c",
    customerId: WF02_TSM_CUSTOMER_ID,
    status: "DRAFT",
    revision: 1,
    validUntil: instantFromNow(14 * 24),
    terms,
    requestedDeliveryDate: addDays(vnDay(), 28),
    lines: [
      {
        id: "c41e8a07-2b3d-4f5e-9a6b-1c2d3e4f5a6c",
        lineNo: 1,
        sku: TSM_SKU,
        cartons: 120,
        unitsPerCarton: 1000,
        // 900 đ/ly ở bậc 100 thùng: dưới giá sàn 931 đ (giá vốn 846 đ) → phải duyệt; 840 đ/ly từ 200 thùng: dưới cả giá
        // vốn 846 đ → Quản lý kinh doanh duyệt phải ghi lý do (BR-Q15)
        tiers: [
          { minQuantity: 100, unitPrice: 900 },
          { minQuantity: 200, unitPrice: 840 },
        ],
        taxClass: "STANDARD",
        taxRate: taxRateOn("STANDARD", vnDay()),
        acceptedCartons: null,
        acceptedUnitPrice: null,
      },
    ],
    fees: [],
    sentAt: null,
    sentBy: null,
    respondedAt: null,
    respondedBy: null,
    customerFeedback: null,
    cancellationReason: null,
    convertedOrderId: null,
    convertedAt: null,
    history: [
      {
        revision: 1,
        fromStatus: null,
        toStatus: "DRAFT",
        reason: null,
        changedAt: created,
        changedBy: WF02_USERS.sales,
      },
    ],
    createdAt: created,
    createdBy: WF02_USERS.sales,
    version: 1,
    priceReviewPending: true,
  };
  const check = priceCheckOf(quote);
  quote.priceReviews = [
    {
      id: "7e1d0c2b-4a5f-4b6e-8c7d-9e0f1a2b3c4d",
      revision: 1,
      outcome: "PENDING",
      submittedAt: submitted,
      submittedBy: WF02_USERS.sales,
      submittedByName: "Trần Văn Sales (demo)",
      // policy `priceReviewDueHours` (seed 8)
      dueAt: new Date(Date.parse(submitted) + 8 * 3_600_000).toISOString(),
      decidedAt: null,
      decidedBy: null,
      decidedByName: null,
      note: null,
      lines: check.lines,
      submittedFigures: measureNow(quote) ?? [],
    },
  ];
  return quote;
}
