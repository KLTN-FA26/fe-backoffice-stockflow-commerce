/**
 * Bank transaction — chỗ cắm cho "Gợi ý khớp" của trợ lý (kế hoạch v2 FE-4b; contract trợ lý §2.1). Feature không import
 * chéo nhau nên màn giao dịch chỉ đưa ra một khe tuỳ chọn, đặt dưới "Đợt có thể khớp" với cùng điều kiện (`assign`);
 * chỗ ghép (`components/backoffice/BankTransactionDetailWithSuggestions`) vẽ khối. `MatchingInstallments` không đổi.
 * Không truyền khe → màn giao dịch y như trước.
 */

import type { ReactNode } from "react";
import type { BankTransaction } from "./types";

/** Đợt được chọn từ gợi ý → mở `AssignDialog` có sẵn. `customerId` null (BE chưa trả) → hộp gán không chọn sẵn khách. */
export interface BankTransactionSuggestionPick {
  customerId: string | null;
  installmentId: string;
}

export interface BankTransactionSuggestionSlotProps {
  transaction: BankTransaction;
  onPick: (pick: BankTransactionSuggestionPick) => void;
}

export type BankTransactionSuggestionSlot = (
  props: BankTransactionSuggestionSlotProps,
) => ReactNode;

export interface BankTransactionDetailProps {
  id: string;
  /** Khe "Gợi ý khớp" của trợ lý (kế hoạch v2 FE-4b); không truyền → màn như cũ. */
  suggestionSlot?: BankTransactionSuggestionSlot;
}
