import { CONTRACT_SCHEDULE_LABELS } from "@/constants/labels-contract-schedule";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { InfoTip } from "@/components/shared/InfoTip";

/** The (i) beside "Giá trị đợt": a batch's value is its goods only, so it differs from the order's total (S06-7). */
export function BatchValueNote() {
  return (
    <InfoTip
      label={ORDER_CONTRACT_LABELS.schedule.valueInfo}
      text={CONTRACT_SCHEDULE_LABELS.batchValueNote}
    />
  );
}
