import type { PaymentScheduleQueueRow } from "./types";

/**
 * Phần trả sau giao của lịch (tổng tỷ lệ các đợt `AFTER_DELIVERY`, theo phần trăm) — điều Kế toán cân nhắc khi duyệt
 * (18 BR-03: đợt sau giao là công nợ). Cộng theo phần trăm nghìn để không lệch số lẻ.
 */
export function afterDeliveryShare(schedule: PaymentScheduleQueueRow["schedule"]): number {
  const total = schedule.installments
    .filter((line) => line.milestone === "AFTER_DELIVERY")
    .reduce((sum, line) => sum + Math.round(line.percent * 100), 0);
  return total / 100;
}
