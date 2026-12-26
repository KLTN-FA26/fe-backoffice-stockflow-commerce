import { AlertTriangle, CalendarX2 } from "lucide-react";

import { PAYMENT_LABELS, PAYMENT_LIST_LABELS } from "@/constants/labels-payment";
import { INSTALLMENT_DISPLAY_STATUS_BY_API } from "@/constants/payment";

import { todayIso } from "@/lib/date-range";
import { formatDayMonth } from "@/lib/format/date";

import { StatusDot } from "@/components/shared/StatusDot";

import type { InstallmentDisplayStatus } from "@/constants/payment";

/** The report sends the status as free text: a value this version does not know reads as unknown, never as a crash. */
const statusKey = (status: string): InstallmentDisplayStatus =>
  (Object.keys(INSTALLMENT_DISPLAY_STATUS_BY_API) as InstallmentDisplayStatus[]).find(
    (key) => key === status,
  ) ?? "UNKNOWN";

/**
 * Trạng thái THẬT của đợt (Đến hạn / Thanh toán một phần…) + dòng "Quá hạn N ngày" khi quá hạn (BO-UX-37): quá hạn không
 * thay mất "thanh toán một phần". Đợt đã tới mốc (DUE) mà hạn trả còn ở phía trước đọc "Chờ thu · hạn dd/MM", "Đến hạn" chỉ
 * khi hạn là hôm nay (accounting plan 1.2). Mọi danh sách đợt (Đợt thanh toán, báo cáo, công nợ một khách) dùng chung.
 */
export function InstallmentStatus({
  status,
  dueDate,
  overdueDays,
}: {
  status: string;
  dueDate: string | null | undefined;
  /** `null` = not overdue. */
  overdueDays: number | null;
}) {
  const waiting = status === "DUE" && !!dueDate && dueDate > todayIso();
  return (
    <span className="inline-flex flex-col items-start gap-0.5 whitespace-nowrap">
      <StatusDot
        domain="payment"
        status={INSTALLMENT_DISPLAY_STATUS_BY_API[statusKey(status)]}
        label={
          waiting ? PAYMENT_LABELS.installments.waitingDue(formatDayMonth(dueDate)) : undefined
        }
      />
      {overdueDays !== null && (
        <span className="text-ink-primary inline-flex items-center gap-1 text-xs font-medium">
          <CalendarX2 className="text-dot-danger size-3.5" aria-hidden="true" />
          {PAYMENT_LIST_LABELS.overdueDays(overdueDays)}
        </span>
      )}
    </span>
  );
}

/** "Đang chặn bàn giao" (docs 15 BR-08): an installment before delivery that is still owed. Ink text, the tone on the icon. */
export function HandoverBlockedMark() {
  return (
    <span className="text-ink-primary inline-flex items-center gap-1 text-xs">
      <AlertTriangle className="text-dot-warning size-3.5" aria-hidden="true" />
      {PAYMENT_LABELS.installments.handoverBlocked}
    </span>
  );
}
