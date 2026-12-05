"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";
import { BANK_TRANSACTION_LIMITS } from "@/constants/bank-transaction";

import { bankTransactionErrorMessage, useIgnoreBankTransaction } from "@/features/bank-transaction";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import { bankLedgerKeys } from "../queries";

import type { BankLedgerRow } from "../types";

const L = BANK_LEDGER_LABELS.ignoreDialog;

/**
 * "Đánh dấu bỏ qua" cho giao dịch TIỀN RA chưa khớp hoàn tiền — đúng endpoint bỏ qua có sẵn (lý do bắt buộc ≤ 500). Xong thì
 * tải lại sổ: dòng đổi pill sang "Bỏ qua". BE kiểm lại quyền `payment-bank-transactions:UPDATE` và trạng thái chờ.
 */
export function IgnoreRowDialog({
  row,
  onClose,
}: {
  row: BankLedgerRow | null;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const ignore = useIgnoreBankTransaction();
  const close = () => {
    setError(null);
    onClose();
  };
  return (
    <ConfirmDialog
      open={row !== null}
      onOpenChange={(next) => !next && close()}
      title={L.title}
      description={L.description}
      confirmLabel={L.confirm}
      requireReason
      reasonLabel={L.reasonLabel}
      reasonMaxLength={BANK_TRANSACTION_LIMITS.noteMax}
      loading={ignore.isPending}
      closeOnConfirm={false}
      error={error ?? undefined}
      onConfirm={(reason) => {
        if (!row) return;
        ignore.mutate(
          { id: row.id, reason: (reason ?? "").trim() },
          {
            // Thành công: mutation đã tải lại sổ (`QUERY_ROOTS.bankLedger`) — dòng đổi pill sang "Bỏ qua"
            onSuccess: close,
            onError: (failure) => {
              // Giao dịch đã được xử lý ở nơi khác → tải lại sổ, câu báo của module giao dịch ngân hàng
              void queryClient.invalidateQueries({ queryKey: bankLedgerKeys.all });
              setError(bankTransactionErrorMessage(failure));
            },
          },
        );
      }}
    />
  );
}
