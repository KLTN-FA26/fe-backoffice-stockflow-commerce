"use client";

import { useState } from "react";

import { AssignDialog } from "./AssignDialog";

import type {
  BankTransactionSuggestionPick,
  BankTransactionSuggestionSlot,
} from "../suggestion-slot";
import type { BankTransaction } from "../types";

/**
 * Vẽ khe gợi ý khớp (kế hoạch v2 FE-4b) và mở `AssignDialog` có sẵn khi người dùng chọn một gợi ý — cùng hộp gán, cùng
 * cách điền sẵn như nút "Gắn" của "Đợt có thể khớp". Thiếu `customerId` (BE chưa trả) → hộp gán không chọn sẵn khách;
 * Kế toán chọn khách / tìm đợt như khi gán tay.
 */
export function SuggestionSlotHost({
  transaction,
  slot,
}: {
  transaction: BankTransaction;
  slot: BankTransactionSuggestionSlot;
}) {
  const [picked, setPicked] = useState<BankTransactionSuggestionPick | null>(null);
  return (
    <>
      {slot({ transaction, onPick: setPicked })}
      {picked && (
        <AssignDialog
          transaction={transaction}
          initial={{ customerId: picked.customerId ?? "", installmentId: picked.installmentId }}
          onClose={() => setPicked(null)}
        />
      )}
    </>
  );
}
