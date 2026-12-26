import { AFTER_DELIVERY_LABELS } from "@/constants/labels-payment-schedule";

import { formatRatePercent } from "@/lib/format/number";

/** One installment of a customer's payment schedule, as far as these sums need it. */
interface ScheduleLine {
  readonly milestone: string;
  readonly percent: number;
  readonly dueDays: number;
}

export interface AfterDeliveryTerms {
  /** Percent of the contract paid after the goods are handed over. */
  readonly share: number;
  /** Days the customer then has: the soonest and the latest of those installments. */
  readonly minDays: number;
  readonly maxDays: number;
}

/**
 * What a payment schedule lets the customer owe (18 BR-03: an installment after delivery is credit): the share paid after
 * delivery and the days they have for it. `null` when everything is paid before the goods go out. The shares are added in
 * hundredths of a percent, so 33.33 + 33.33 stays 66.66.
 */
export function afterDeliveryTerms(
  installments: readonly ScheduleLine[],
): AfterDeliveryTerms | null {
  const lines = installments.filter((line) => line.milestone === "AFTER_DELIVERY");
  if (lines.length === 0) return null;
  const days = lines.map((line) => line.dueDays);
  return {
    share: lines.reduce((sum, line) => sum + Math.round(line.percent * 100), 0) / 100,
    minDays: Math.min(...days),
    maxDays: Math.max(...days),
  };
}

/** "Trả sau giao 70%, hạn 30 ngày", said the same way in every place accounting decides on it. */
export function afterDeliveryText({ share, minDays, maxDays }: AfterDeliveryTerms): string {
  return AFTER_DELIVERY_LABELS.terms(
    formatRatePercent(share),
    AFTER_DELIVERY_LABELS.days(minDays, maxDays),
  );
}
