"use client";

import { PRODUCTION_LABELS, SAMPLE_QUEUE_LABELS } from "@/constants";

import { useSampleRounds } from "@/features/production-order/sample-hooks";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Skeleton } from "@/components/shared/Skeleton";

import { SampleMediaDialog } from "../sample/SampleMediaDialog";

import type { SampleQueueAction } from "@/features/production-order/sample-queue-selectors";

/**
 * Mở vòng mẫu ngay từ hàng chờ: tải các vòng của đơn (SKU nào được tải ảnh, số lần miễn phí) rồi mở đúng hộp tải ảnh của
 * chi tiết đơn — cùng luật, cùng lỗi BE. Đang tải / lỗi tải → một hộp giữ chỗ, đóng được.
 */
export function QueueRoundDialog({
  orderId,
  action,
  onClose,
}: {
  orderId: string;
  action: SampleQueueAction;
  onClose: () => void;
}) {
  const rounds = useSampleRounds(orderId, true);
  if (rounds.data)
    return (
      <SampleMediaDialog
        mode={action.mode}
        view={rounds.data}
        roundId={action.roundId}
        onClose={onClose}
      />
    );
  return (
    <FormDialog open onOpenChange={(next) => !next && onClose()}>
      <FormDialogBody
        title={action.label}
        description={SAMPLE_QUEUE_LABELS.loadingRounds}
        submitLabel={action.label}
        canSubmit={false}
        isPending={false}
        error={null}
        onSubmit={() => undefined}
        onCancel={onClose}
      >
        {rounds.isError ? (
          <LoadErrorState
            inline
            error={rounds.error}
            copy={PRODUCTION_LABELS.order.errorCopy}
            onRetry={() => void rounds.refetch()}
          />
        ) : (
          <Skeleton className="h-24 w-full" />
        )}
      </FormDialogBody>
    </FormDialog>
  );
}
