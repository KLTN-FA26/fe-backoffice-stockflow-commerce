"use client";

import { useState } from "react";

import { PRODUCTION_LABELS, PRODUCTION_LIMITS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { productionOrderErrorMessage } from "@/features/production-order/errors";
import {
  useCancelProductionOrder,
  useCloseProductionOrder,
  useSendProductionOrder,
} from "@/features/production-order/mutations";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import type { ProductionOrder } from "@/features/production-order/types";

const D = PRODUCTION_LABELS.dialogs;
const A = PRODUCTION_LABELS.actions;

export type ConfirmActionKind = "send" | "cancel" | "close";

const [SEND_FIRST_STEP, ...SEND_STEPS] = D.sendSteps;

interface Copy {
  title: string;
  description: string;
  confirm: string;
  reason?: string;
  danger?: boolean;
}

const copyOf = (order: ProductionOrder): Record<ConfirmActionKind, Copy> => ({
  // Docs 17 §4.3 bước 7 (chốt lại 2026-11-20): Điều phối sản xuất gửi thẳng, kể cả đơn mình lập
  send: {
    title: D.sendTitle(order.workshopName ?? null),
    description: SEND_FIRST_STEP,
    confirm: A.send,
  },
  // BR-06 (docs 17 §6): huỷ / đóng bắt buộc lý do
  cancel: {
    title: D.cancelTitle,
    description: D.cancelDescription,
    confirm: A.cancel,
    reason: D.cancelReason,
    danger: true,
  },
  close: {
    title: D.closeTitle,
    description: D.closeDescription,
    confirm: A.close,
    reason: D.closeReason,
    danger: true,
  },
});

/**
 * Xác nhận thao tác một bước trên Đơn sản xuất: gửi xưởng (ghi trong hệ thống), huỷ, đóng. Lý do (≤ 500) bắt buộc với
 * huỷ / đóng. Dialog giữ nguyên tới khi thành công; lỗi hiện trong dialog.
 */
export function ConfirmActionDialog({
  kind,
  order,
  onClose,
}: {
  kind: ConfirmActionKind;
  order: ProductionOrder;
  onClose: () => void;
}) {
  const hooks = {
    send: useSendProductionOrder(),
    cancel: useCancelProductionOrder(),
    close: useCloseProductionOrder(),
  };
  const [error, setError] = useState<string | null>(null);
  const copy = copyOf(order)[kind];
  const pending = hooks[kind].isPending;
  const handlers = {
    onSuccess: onClose,
    onError: (failure: unknown) =>
      setError(
        // Gửi lỗi do kho tệp: nói đơn còn Nháp + việc tiếp theo, thay câu lỗi chung
        kind === "send" && failure instanceof ApiError && failure.code === "STORAGE_ERROR"
          ? D.sendStorageError
          : productionOrderErrorMessage(failure),
      ),
  };

  const confirm = (reason?: string) => {
    setError(null);
    const version = { id: order.id, version: order.version };
    const text = reason?.trim() ?? "";
    if (kind === "send") hooks.send.mutate(version, handlers);
    else if (kind === "cancel") hooks.cancel.mutate({ ...version, reason: text }, handlers);
    else hooks.close.mutate({ ...version, reason: text }, handlers);
  };

  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => !next && !pending && onClose()}
      title={copy.title}
      description={copy.description}
      confirmLabel={error ? D.retry : copy.confirm}
      requireReason={Boolean(copy.reason)}
      reasonLabel={copy.reason}
      reasonMaxLength={PRODUCTION_LIMITS.textMax}
      variant={copy.danger ? "danger" : "default"}
      loading={pending}
      closeOnConfirm={false}
      error={error}
      onConfirm={confirm}
    >
      {kind === "send" && (
        <ul className="text-ink-secondary list-disc space-y-1 pl-5 text-[0.8125rem]">
          {SEND_STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ul>
      )}
    </ConfirmDialog>
  );
}
