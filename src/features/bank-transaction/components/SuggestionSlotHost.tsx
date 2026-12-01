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
 * cách điền sẵn như nút "Gắn" của "Đợt có thể khớp". Thiếu `customerId` (BE chưa trả) → lấy khách gợi ý của giao dịch;
 * giao dịch cũng không nhận ra khách → hộp gán không chọn sẵn khách, Kế toán chọn / tìm đợt như khi gán tay.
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
          initial={{
            // Gợi ý thiếu khách (BE chưa trả) → khách gợi ý của chính giao dịch, nếu có; không thì để trống
            customerId: picked.customerId ?? transaction.customerId ?? "",
            installmentId: picked.installmentId,
          }}
          onClose={() => setPicked(null)}
        />
      )}
    </>
  );
}
