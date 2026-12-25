import { afterDeliveryTerms, afterDeliveryText } from "@/lib/domain/payment-schedule";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ConfirmFacts } from "@/components/shared/ConfirmDetails";

import { PAYMENT_SCHEDULE_COPY as T } from "./payment-schedule-copy";

import type { PaymentSchedule } from "@/features/customer/types";

const L = T.approval;

/**
 * What accounting is about to let through: whose schedule it is, how much they pay only after the goods arrive and how
 * long they have for it. An approval has no way back, and the contracts drafted from then on follow it.
 */
export function ApproveScheduleDialog({
  customerName,
  schedule,
  open,
  onOpenChange,
  loading,
  error,
  onConfirm,
}: {
  customerName: string;
  schedule: PaymentSchedule;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading: boolean;
  error: string | null;
  onConfirm: () => void;
}) {
  const terms = afterDeliveryTerms(schedule.installments);
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={L.title}
      description={L.description}
      confirmLabel={T.approve}
      variant="default"
      loading={loading}
      error={error}
      closeOnConfirm={false}
      onConfirm={onConfirm}
    >
      <ConfirmFacts
        facts={[
          [L.customer, customerName],
          [L.terms, terms && afterDeliveryText(terms)],
        ]}
      />
    </ConfirmDialog>
  );
}
