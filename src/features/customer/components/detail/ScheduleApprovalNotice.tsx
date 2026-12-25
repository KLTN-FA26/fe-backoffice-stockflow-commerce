"use client";

import { ADMIN_ROUTES } from "@/constants";
import { NEXT_IN_QUEUE_LABELS } from "@/constants/labels-next-in-queue";
import { useDecidedHere } from "@/hooks/use-decided-here";
import { useNextPaymentSchedule } from "@/features/customer/queries";
import { NextInQueue } from "@/components/backoffice/NextInQueue";
import { NoticeStrip } from "@/components/shared/NoticeStrip";
import { PanelLink } from "@/components/shared/QueryPanel";

import { PAYMENT_SCHEDULE_COPY as T } from "./payment-schedule-copy";

import type { PaymentSchedule } from "@/features/customer/types";

/**
 * Where the schedule stands with accounting. Who approves them has a way back to the queue while this one waits, and the
 * next one once they have dealt with it here: approved, or changed so that nothing is paid after delivery any more.
 */
export function ScheduleApprovalNotice({
  schedule,
  canApprove,
}: {
  schedule: PaymentSchedule;
  canApprove: boolean;
}) {
  const waiting = schedule.awaitingApproval;
  const decided = useDecidedHere(waiting) && canApprove;
  const next = useNextPaymentSchedule(schedule.customerId, decided);
  if (decided)
    return (
      <NoticeStrip
        tone="positive"
        action={<NextInQueue next={next} emptyLabel={NEXT_IN_QUEUE_LABELS.scheduleEmpty} />}
      >
        {schedule.paysAfterDelivery ? T.approved : T.approvalNotNeeded}
      </NoticeStrip>
    );
  if (!waiting) return null;
  return (
    <NoticeStrip
      tone="warning"
      action={
        canApprove && <PanelLink href={ADMIN_ROUTES.paymentSchedulesAwaiting}>{T.queue}</PanelLink>
      }
    >
      {T.awaiting}
    </NoticeStrip>
  );
}
