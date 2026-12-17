"use client";

import { PriceReviewPanel } from "@/features/assistant/slots";
import { CustomerHistoryCard } from "@/features/customer-history";
import { QuoteDetail } from "@/features/quote";

import type { QuoteAssistantSlot, QuoteCustomerHistorySlot } from "@/features/quote/assistant-slot";

/**
 * Chỗ ghép chi tiết báo giá với "Soát giá (trợ lý)" (kế hoạch v2 FE-4a, contract trợ lý §1.4). Hai feature không import
 * chéo nhau (feature-architecture.md), nên đây là nơi duy nhất biết cả hai. Khe là hàm nên không truyền thẳng từ Server
 * Component của `page.tsx` được. Khối tự ẩn khi cờ `ASSISTANT_UI` tắt hoặc thiếu `sales-quote-price-approvals:APPROVE`.
 */
const renderAssistant: QuoteAssistantSlot = ({ quoteId }) => <PriceReviewPanel quoteId={quoteId} />;

/** The customer history beside the price review (survey C6, flow step 7); the card gates itself on its permissions. */
const renderCustomerHistory: QuoteCustomerHistorySlot = ({ customerId, skus }) => (
  <CustomerHistoryCard customerId={customerId} skus={skus} titled />
);

export function QuoteDetailWithAssistant({ id }: { id: string }) {
  return (
    <QuoteDetail
      id={id}
      assistantSlot={renderAssistant}
      customerHistorySlot={renderCustomerHistory}
    />
  );
}
