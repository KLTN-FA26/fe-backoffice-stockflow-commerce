"use client";

import { useState } from "react";

import { CUSTOMER_SECTIONS } from "@/constants";
import { PAYMENT_SCHEDULE_PERMISSIONS } from "@/constants/permissions";
import { useCan } from "@/lib/auth";
import { formatDateTime } from "@/lib/format/date";
import { paymentScheduleErrorMessage } from "@/features/customer/errors";
import { useApprovePaymentSchedule } from "@/features/customer/mutations";
import { usePaymentSchedule } from "@/features/customer/queries";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { Notice } from "@/components/shared/Notice";
import { Skeleton } from "@/components/shared/Skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { ApproveScheduleDialog } from "./ApproveScheduleDialog";
import { PAYMENT_SCHEDULE_COPY as T } from "./payment-schedule-copy";
import { PaymentScheduleDialog } from "./PaymentScheduleDialog";
import { PaymentScheduleTable } from "./PaymentScheduleTable";

const byWhom = (name: string | null | undefined, at: string | null | undefined) =>
  [name, at && formatDateTime(at)].filter(Boolean).join(", ");

/**
 * Lịch thanh toán mặc định trong tab "Tiền" của trang khách (HOP-DONG-API-1 §E4, S-1/S-2/S-2b): bảng đợt, tổng 100%, ghi chú, người đặt /
 * duyệt, phiên bản; "Chờ Kế toán duyệt" khi có đợt sau giao chưa duyệt. Sửa với `:UPDATE` (hộp thoại), "Duyệt" với
 * `:APPROVE` khi đang chờ, hỏi lại một lần với tên khách và phần trả sau. Chưa có lịch riêng (`configured=false`) → hiện
 * lịch mặc định của BE. UI-only — BE kiểm lại quyền và người phụ trách (BR-S12).
 */
export function PaymentScheduleCard({
  customerId,
  customerName,
}: {
  customerId: string;
  customerName: string;
}) {
  const canRead = useCan(PAYMENT_SCHEDULE_PERMISSIONS.read);
  const canUpdate = useCan(PAYMENT_SCHEDULE_PERMISSIONS.update);
  const canApprove = useCan(PAYMENT_SCHEDULE_PERMISSIONS.approve);
  const query = usePaymentSchedule(customerId, canRead);
  const approve = useApprovePaymentSchedule();
  const [editing, setEditing] = useState(false);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const schedule = query.data;
  const mayApprove = canApprove && schedule?.awaitingApproval === true;
  // Someone else may approve it first: the dialog goes with the button, and the refusal is then read in the card
  if (approving && schedule && !mayApprove) setApproving(false);

  const askApproval = (open: boolean) => {
    setError(null);
    setApproving(open);
  };
  const confirmApproval = () => {
    if (!schedule) return;
    setError(null);
    approve.mutate(
      { customerId, expectedVersion: schedule.version },
      {
        onSuccess: () => setApproving(false),
        onError: (failure) => setError(paymentScheduleErrorMessage(failure)),
      },
    );
  };

  if (!canRead) return null;
  const actions = schedule ? (
    <div className="flex flex-wrap justify-end gap-2">
      {mayApprove && (
        <Button type="button" size="sm" onClick={() => askApproval(true)}>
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
          {error && !approving && <Notice tone="danger">{error}</Notice>}
          {schedule && <PaymentScheduleTable schedule={schedule} />}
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
      {schedule && (
        <ApproveScheduleDialog
          customerName={customerName}
          schedule={schedule}
          open={approving}
          onOpenChange={askApproval}
          loading={approve.isPending}
          error={error}
          onConfirm={confirmApproval}
        />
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
