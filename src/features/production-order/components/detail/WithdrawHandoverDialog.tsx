"use client";

import { PRODUCTION_LABELS } from "@/constants";
import { formatNumber } from "@/lib/format";

import {
  isStaleProductionOrderError,
  productionOrderErrorMessage,
} from "@/features/production-order/errors";
import { openHandoverCartons } from "@/features/production-order/handover";
import { useWithdrawHandover } from "@/features/production-order/mutations";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import type { OpenHandover } from "@/features/production-order/types";

const L = PRODUCTION_LABELS.handover;

/**
 * Rút một lần bàn giao kho chưa đếm (BE `POST /goods-receipts/{id}/handover-withdrawal`): phiếu nháp bị huỷ, thùng về lại
 * phần còn phải làm. Kho đã đếm (HANDOVER_COUNTING_STARTED) hay phiếu đã xong thì bấm lại cũng vậy, nên khoá nút.
 */
export function WithdrawHandoverDialog({
  handover,
  onClose,
}: {
  handover: OpenHandover;
  onClose: () => void;
}) {
  const withdraw = useWithdrawHandover();
  const submit = () => withdraw.mutate(handover.receiptId, { onSuccess: onClose });
  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => !next && !withdraw.isPending && onClose()}
      title={L.withdrawTitle(handover.receiptNumber)}
      description={L.withdrawDescription(formatNumber(openHandoverCartons(handover)))}
      confirmLabel={L.withdraw}
      loading={withdraw.isPending}
      closeOnConfirm={false}
      confirmDisabled={withdraw.isError && isStaleProductionOrderError(withdraw.error)}
      error={withdraw.isError ? productionOrderErrorMessage(withdraw.error) : null}
      onConfirm={submit}
    />
  );
}
