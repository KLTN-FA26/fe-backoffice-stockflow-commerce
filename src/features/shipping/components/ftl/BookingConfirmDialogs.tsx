"use client";

import { useState } from "react";

import { SHIPPING_LIMITS, UI_LABELS } from "@/constants";
import { shippingErrorMessage } from "@/features/shipping/errors";
import { useCancelLoadBooking } from "@/features/shipping/ftl-mutations";
import { cancelBookingInputSchema } from "@/features/shipping/input-schemas";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import type { Load } from "@/features/shipping/types";

const C = UI_LABELS.shipping.ftl.cancelBookingDialog;

/** Huỷ đặt xe trước khi bàn giao (BE `booking-cancellation`): xe về PLANNED, bắt buộc nêu lý do. */
export function CancelBookingDialog({ load, onClose }: { load: Load; onClose: () => void }) {
  const cancel = useCancelLoadBooking({ onSuccess: onClose });
  const [error, setError] = useState<string | null>(null);
  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => !next && !cancel.isPending && onClose()}
      title={`${C.title} ${load.code}`}
      description={C.description}
      confirmLabel={C.confirm}
      requireReason
      reasonLabel={C.reason}
      reasonMaxLength={SHIPPING_LIMITS.cancelReasonMax}
      variant="danger"
      loading={cancel.isPending}
      closeOnConfirm={false}
      error={error}
      onConfirm={(reason) => {
        const parsed = cancelBookingInputSchema.safeParse({ reason });
        if (!parsed.success) {
          setError(parsed.error.issues[0]?.message ?? null);
          return;
        }
        setError(null);
        cancel.mutate(
          { loadId: load.loadId, reason: parsed.data.reason },
          { onError: (e) => setError(shippingErrorMessage(e)) },
        );
      }}
    />
  );
}
