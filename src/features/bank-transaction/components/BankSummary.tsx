"use client";

import { BANK_TRANSACTION_LABELS } from "@/constants/bank-transaction";
import { formatMoney } from "@/lib/format/money";

import { useBankSummary } from "../queries";

import type { ListBankTransactionParams } from "../api";

const L = BANK_TRANSACTION_LABELS;

/**
 * Số giao dịch và tổng tiền về của MỌI giao dịch khớp bộ lọc đang xem (K2, `GET /bank-transactions/summary`): cùng
 * trạng thái / ngày / số tiền với bảng, không chỉ trang đang xem. Một dòng như tổng phiếu thu.
 */
export function BankSummary({
  filters,
  enabled,
}: {
  filters: Omit<ListBankTransactionParams, "page" | "size">;
  enabled: boolean;
}) {
  const summary = useBankSummary(filters, enabled);
  if (!enabled) return null;
  const data = summary.data;
  return (
    <p className="text-ink-secondary mb-3 text-sm" aria-live="polite">
      {summary.isError ? (
        L.summaryError
      ) : data ? (
        <>
          <span className="tabular-nums">{L.summaryCount(data.count)}</span>
          {data.count > 0 && (
            <>
              {" · "}
              {L.summaryTotal}{" "}
              <span className="text-ink-primary font-semibold tabular-nums">
                {formatMoney(data.totalAmount, data.currency)}
              </span>
            </>
          )}
        </>
      ) : null}
    </p>
  );
}
