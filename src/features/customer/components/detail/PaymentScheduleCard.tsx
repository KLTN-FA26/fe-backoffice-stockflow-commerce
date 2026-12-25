"use client";

import { useState } from "react";

import { CUSTOMER_SECTIONS } from "@/constants";
import { INSTALLMENT_MILESTONE_LABELS } from "@/constants/labels-payment";
import { PAYMENT_SCHEDULE_PERMISSIONS } from "@/constants/permissions";
import { useCan } from "@/lib/auth";
import { formatDateTime } from "@/lib/format/date";
import { formatRatePercent } from "@/lib/format/number";
import { paymentScheduleErrorMessage } from "@/features/customer/errors";
import { useApprovePaymentSchedule } from "@/features/customer/mutations";
import { percentTotal } from "@/features/customer/payment-schedule-schemas";
import { usePaymentSchedule } from "@/features/customer/queries";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { Notice } from "@/components/shared/Notice";
import { Skeleton } from "@/components/shared/Skeleton";
import { CELL as LOOK } from "@/components/shared/column-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { PAYMENT_SCHEDULE_COPY as T } from "./payment-schedule-copy";
import { PaymentScheduleDialog } from "./PaymentScheduleDialog";

import type { PaymentInstallment, PaymentSchedule } from "@/features/customer/types";

const C = T.columns;
const CELL = "py-1.5 pr-3";
const NUM = `${CELL} text-right ${LOOK.number}`;

const milestoneLabel = (milestone: PaymentInstallment["milestone"]) =>
  milestone === "UNKNOWN" ? T.unknownMilestone : INSTALLMENT_MILESTONE_LABELS[milestone];

const byWhom = (name: string | null | undefined, at: string | null | undefined) =>
  [name, at && formatDateTime(at)].filter(Boolean).join(", ");

function InstallmentTable({ schedule }: { schedule: PaymentSchedule }) {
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

/**
 * Lịch thanh toán mặc định trong tab "Tiền" của trang khách (HOP-DONG-API-1 §E4, S-1/S-2/S-2b): bảng đợt, tổng 100%, ghi chú, người đặt /
 * duyệt, phiên bản; "Chờ Kế toán duyệt" khi có đợt sau giao chưa duyệt. Sửa với `:UPDATE` (hộp thoại), "Duyệt" với
 * `:APPROVE` khi đang chờ. Chưa có lịch riêng (`configured=false`) → hiện lịch mặc định của BE. UI-only — BE kiểm lại
 * quyền và người phụ trách (BR-S12).
 */
export function PaymentScheduleCard({ customerId }: { customerId: string }) {
  const canRead = useCan(PAYMENT_SCHEDULE_PERMISSIONS.read);
  const canUpdate = useCan(PAYMENT_SCHEDULE_PERMISSIONS.update);
  const canApprove = useCan(PAYMENT_SCHEDULE_PERMISSIONS.approve);
  const query = usePaymentSchedule(customerId, canRead);
  const approve = useApprovePaymentSchedule();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const schedule = query.data;

  if (!canRead) return null;
  const actions = schedule ? (
    <div className="flex flex-wrap justify-end gap-2">
      {canApprove && schedule.awaitingApproval && (
        <Button
          type="button"
          size="sm"
          disabled={approve.isPending}
          onClick={() => {
            setError(null);
            approve.mutate(
              { customerId, expectedVersion: schedule.version },
              { onError: (failure) => setError(paymentScheduleErrorMessage(failure)) },
            );
          }}
        >
          {T.approve}
        </Button>
      )}
      {canUpdate && (
        <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
          {schedule.configured ? T.edit : T.create}
        </Button>
      )}
    </div>
  ) : undefined;

  return (
    <DetailPanel
      id={CUSTOMER_SECTIONS.paymentSchedule}
      title={T.title}
      description={T.templateNotice}
      actions={actions}
    >
      {query.isPending ? (
        <Skeleton className="h-24" />
      ) : query.isError ? (
        <Notice tone="danger">
          {T.loadError}{" "}
          <Button type="button" size="sm" variant="outline" onClick={() => void query.refetch()}>
            {T.retry}
          </Button>
        </Notice>
      ) : (
        <div className="space-y-3">
          {schedule && !schedule.configured && <Notice tone="info">{T.defaultNotice}</Notice>}
          {schedule?.awaitingApproval && <Badge variant="outline">{T.awaiting}</Badge>}
          {error && <Notice tone="danger">{error}</Notice>}
          {schedule && <InstallmentTable schedule={schedule} />}
          {schedule?.configured && (
            <FactGrid>
              {schedule.note && <Fact label={T.note}>{schedule.note}</Fact>}
              {(schedule.setByName || schedule.setAt) && (
                <Fact label={T.setBy}>{byWhom(schedule.setByName, schedule.setAt)}</Fact>
              )}
              <Fact label={T.approvedBy}>
                {byWhom(schedule.approvedByName, schedule.approvedAt) || T.notApproved}
              </Fact>
              <Fact label={T.version}>{schedule.version}</Fact>
            </FactGrid>
          )}
        </div>
      )}
      {canUpdate && (
        <PaymentScheduleDialog
          customerId={customerId}
          schedule={schedule}
          canApprove={canApprove}
          open={editing}
          onOpenChange={setEditing}
        />
      )}
    </DetailPanel>
  );
}
