import { INSTALLMENT_MILESTONE_LABELS } from "@/constants/labels-payment";
import { formatRatePercent } from "@/lib/format/number";
import { percentTotal } from "@/features/customer/payment-schedule-schemas";
import { CELL as LOOK } from "@/components/shared/column-helpers";

import { PAYMENT_SCHEDULE_COPY as T } from "./payment-schedule-copy";

import type { PaymentInstallment, PaymentSchedule } from "@/features/customer/types";

const C = T.columns;
const CELL = "py-1.5 pr-3";
const NUM = `${CELL} text-right ${LOOK.number}`;

const milestoneLabel = (milestone: PaymentInstallment["milestone"]) =>
  milestone === "UNKNOWN" ? T.unknownMilestone : INSTALLMENT_MILESTONE_LABELS[milestone];

/** The installments of a customer's payment schedule and their total. */
export function PaymentScheduleTable({ schedule }: { schedule: PaymentSchedule }) {
  const total = percentTotal(schedule.installments.map((line) => line.percent));
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[0.8125rem]">
        <thead className="text-ink-primary text-left text-xs">
          <tr>
            <th scope="col" className={CELL}>
              {C.seq}
            </th>
            <th scope="col" className={CELL}>
              {C.name}
            </th>
            <th scope="col" className={`${CELL} text-right`}>
              {C.percent}
            </th>
            <th scope="col" className={CELL}>
              {C.milestone}
            </th>
            <th scope="col" className={`${CELL} text-right`}>
              {C.dueDays}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--table-line)]">
          {schedule.installments.map((line) => (
            <tr key={line.seq}>
              <td className={`${CELL} ${LOOK.ref}`}>{line.seq}</td>
              <td className={`${CELL} ${LOOK.name}`}>{line.name}</td>
              <td className={NUM}>{formatRatePercent(line.percent)}</td>
              <td className={`${CELL} ${LOOK.text}`}>{milestoneLabel(line.milestone)}</td>
              <td className={NUM}>{line.dueDays}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <td className={CELL} colSpan={2}>
              {T.total}
            </td>
            <td className={NUM}>{formatRatePercent(total)}</td>
            <td colSpan={2} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
