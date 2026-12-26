import Link from "next/link";

import { ADMIN_ROUTES, CUSTOMER_FALLBACK_LABEL } from "@/constants";
import { CREDIT_POSITION_LABELS } from "@/constants/labels-credit-position";
import { AFTER_DELIVERY_LABELS } from "@/constants/labels-payment-schedule";

import { afterDeliveryTerms } from "@/lib/domain/payment-schedule";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { formatRatePercent } from "@/lib/format/number";

import { CreditPositionCell } from "@/components/backoffice/CreditPositionCell";
import { CELL, StackText, ToneDot } from "@/components/shared/column-helpers";

import { PAYMENT_SCHEDULE_QUEUE_LABELS as L } from "../labels";
import { scheduleApproval } from "../selectors";

import type { CreditPosition } from "@/lib/references/credit-positions";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { ScheduleApproval } from "../selectors";
import type { PaymentScheduleQueueRow } from "../types";

const C = L.columns;

const APPROVAL_TONE = {
  awaiting: "warning",
  approved: "positive",
  notNeeded: "neutral",
} as const satisfies Record<ScheduleApproval, string>;

/** Where the schedule stands with accounting; once approved, by whom and when. */
function ApprovalCell({ schedule }: { schedule: PaymentScheduleQueueRow["schedule"] }) {
  const approval = scheduleApproval(schedule);
  const by =
    approval === "approved" &&
    [schedule.approvedByName, schedule.approvedAt && formatDate(schedule.approvedAt)]
      .filter(Boolean)
      .join(" · ");
  return (
    <span className="flex flex-col items-start gap-0.5">
      <ToneDot tone={APPROVAL_TONE[approval]} label={L.approval[approval]} />
      {by && <span className={CELL.sub}>{by}</span>}
    </span>
  );
}

/** How much the customer pays only once the goods are there, and how long they then have: what is being approved. */
function AfterDeliveryCell({ schedule }: { schedule: PaymentScheduleQueueRow["schedule"] }) {
  const terms = afterDeliveryTerms(schedule.installments);
  return (
    <span className="flex flex-col items-end gap-0.5">
      <span className={CELL.number}>{formatRatePercent(terms?.share ?? 0)}</span>
      {terms && (
        <span className={CELL.sub}>{AFTER_DELIVERY_LABELS.days(terms.minDays, terms.maxDays)}</span>
      )}
    </span>
  );
}

/**
 * The queue's columns in the order accounting decides: whose schedule, where it stands, what it lets them owe, what they owe
 * already. `credit` is `null` when that cannot be read, and then there is no column for it.
 */
export function buildQueueColumns(
  credit: Map<string, CreditPosition> | null | undefined,
): ColumnDef<PaymentScheduleQueueRow>[] {
  return [
    {
      key: "customer",
      header: C.customer,
      className: "min-w-56 whitespace-normal",
      cell: (row) => (
        <StackText
          main={
            <Link
              href={ADMIN_ROUTES.customers.paymentSchedule(row.customerId)}
              className="text-accent-text hover:underline"
              onClick={(event) => event.stopPropagation()}
            >
              {row.customerName ?? CUSTOMER_FALLBACK_LABEL}
            </Link>
          }
          sub={row.customerCode}
        />
      ),
    },
    {
      key: "status",
      header: C.status,
      cell: (row) => <ApprovalCell schedule={row.schedule} />,
    },
    {
      key: "afterDelivery",
      header: C.afterDelivery,
      align: "right",
      cell: (row) => <AfterDeliveryCell schedule={row.schedule} />,
    },
    ...(credit === null
      ? []
      : [
          {
            key: "credit",
            header: CREDIT_POSITION_LABELS.column,
            align: "right" as const,
            cell: (row: PaymentScheduleQueueRow) => (
              <CreditPositionCell position={credit?.get(row.customerId)} />
            ),
          },
        ]),
    {
      key: "salesOwner",
      header: C.salesOwner,
      cell: (row) => row.salesOwnerName ?? L.noOwner,
    },
    {
      key: "setAt",
      header: C.setAt,
      cell: (row) => (
        <span className="flex flex-col gap-0.5">
          <span className={CELL.date}>
            {row.schedule.setAt ? formatDateTime(row.schedule.setAt) : "—"}
          </span>
          {row.schedule.setByName && <span className={CELL.sub}>{row.schedule.setByName}</span>}
        </span>
      ),
    },
  ];
}
