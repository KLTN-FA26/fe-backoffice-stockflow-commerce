import { afterDeliveryTerms } from "@/lib/domain/payment-schedule";

import type { PaymentScheduleQueueRow } from "./types";

/** Phần trả sau giao của lịch, theo phần trăm: điều Kế toán cân nhắc khi duyệt (18 BR-03: đợt sau giao là công nợ). */
export function afterDeliveryShare(schedule: PaymentScheduleQueueRow["schedule"]): number {
  return afterDeliveryTerms(schedule.installments)?.share ?? 0;
}
