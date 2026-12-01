"use client";

import { PriceReviewPanel } from "@/features/assistant/components/slots";
import { QuoteDetail } from "@/features/quote";

import type { QuoteAssistantSlot } from "@/features/quote/assistant-slot";

/**
 * Chỗ ghép chi tiết báo giá với "Soát giá (trợ lý)" (kế hoạch v2 FE-4a, contract trợ lý §1.4). Hai feature không import
 * chéo nhau (feature-architecture.md), nên đây là nơi duy nhất biết cả hai. Khe là hàm nên không truyền thẳng từ Server
 * Component của `page.tsx` được. Khối tự ẩn khi cờ `ASSISTANT_UI` tắt hoặc thiếu `sales-quote-price-approvals:APPROVE`.
 */
const renderAssistant: QuoteAssistantSlot = ({ quoteId }) => <PriceReviewPanel quoteId={quoteId} />;

export function QuoteDetailWithAssistant({ id }: { id: string }) {
  return <QuoteDetail id={id} assistantSlot={renderAssistant} />;
}
