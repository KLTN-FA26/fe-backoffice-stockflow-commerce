import type { PaymentScheduleQueueRow } from "./types";

export type ScheduleApproval = "awaiting" | "approved" | "notNeeded";

/**
 * Where a schedule stands with accounting. Only installments after delivery are credit (18 BR-03), so a schedule without
 * them never needed an approval: that is said apart from "approved" (BE `PaymentScheduleResponse.paysAfterDelivery`,
 * `awaitingApproval`).
 */
export function scheduleApproval(schedule: PaymentScheduleQueueRow["schedule"]): ScheduleApproval {
  if (schedule.awaitingApproval) return "awaiting";
  return schedule.paysAfterDelivery ? "approved" : "notNeeded";
}
