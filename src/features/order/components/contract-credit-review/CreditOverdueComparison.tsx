"use client";

import { CREDIT_REVIEW_OVERDUE_LABELS as L } from "@/constants/labels-order";
import { RECEIVABLES_REPORT_PERMISSIONS } from "@/constants/payment";
import { useCan } from "@/lib/auth/components/Can";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { useLiveCreditOverdue } from "../../queries";

import type { ReactNode } from "react";
import type { ContractCreditReview } from "../../contract-credit-review-schemas";

const LINE = "flex justify-end gap-2 whitespace-nowrap";
const KEY = "text-ink-tertiary text-xs";
const MONO = "font-[family-name:var(--font-mono)] text-[0.8125rem] tabular-nums";

/**
 * Quá hạn của khách hai lúc (accounting plan 1.4, K3): số CHỤP lúc Sale gửi duyệt (BE lưu, không tính lại) và số tính HÔM
 * NAY từ báo cáo công nợ (`overdueForCreditCheck` = quá hạn + quá hạn đợt ký) — cùng số màn Công nợ phải thu cho. Người
 * không đọc được báo cáo công nợ chỉ thấy số lúc gửi.
 */
export function CreditOverdueComparison({ row }: { row: ContractCreditReview }) {
  const canReadLive = useCan(RECEIVABLES_REPORT_PERMISSIONS.read);
  const live = useLiveCreditOverdue(row.customerId, canReadLive);
  let today: ReactNode = "…";
  if (live.isError)
    today = (
      <button
        type="button"
        className="text-accent-text text-xs hover:underline"
        onClick={() => void live.refetch()}
      >
        {L.retry}
      </button>
    );
  // Không có dòng trong báo cáo = hôm nay khách không còn nợ nào
  else if (live.isSuccess)
    today = formatMoney(live.data?.overdueForCreditCheck ?? 0, live.data?.currency);
  return (
    <div className="flex flex-col items-end gap-0.5">
      <span className={LINE} title={formatDateTime(row.submittedAt)}>
        <span className={KEY}>{L.snapshot}</span>
        <span className={MONO}>
          {row.overdueAmount == null ? "—" : formatMoney(row.overdueAmount)}
        </span>
      </span>
      {canReadLive && (
        <span className={LINE}>
          <span className={KEY}>{L.today}</span>
          <span className={MONO}>{today}</span>
        </span>
      )}
    </div>
  );
}
