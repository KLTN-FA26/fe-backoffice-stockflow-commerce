"use client";

import { MatchSuggestionsPanel } from "@/features/assistant/components/slots";
import { BankTransactionDetail } from "@/features/bank-transaction";

import type { BankTransactionSuggestionSlot } from "@/features/bank-transaction/suggestion-slot";

/**
 * Chỗ ghép chi tiết giao dịch ngân hàng với "Gợi ý khớp" của trợ lý (kế hoạch v2 FE-4b, contract trợ lý §2.1). Hai
 * feature không import chéo nhau (feature-architecture.md), nên đây là nơi duy nhất biết cả hai: chọn một gợi ý → mở hộp
 * gán có sẵn của `bank-transaction`. Khối tự ẩn khi cờ `ASSISTANT_UI` tắt hoặc thiếu `payment-bank-transactions:READ`.
 */
const renderSuggestions: BankTransactionSuggestionSlot = ({ transaction, onPick }) => (
  <MatchSuggestionsPanel transactionId={transaction.id} onPick={onPick} />
);

export function BankTransactionDetailWithSuggestions({ id }: { id: string }) {
  return <BankTransactionDetail id={id} suggestionSlot={renderSuggestions} />;
}
