"use client";

import { useState } from "react";

import { SHIPPING_LIMITS, UI_LABELS } from "@/constants";
import { unassignmentInputSchema } from "@/features/shipping/assignment-input-schema";
import { useUnassignLoad } from "@/features/shipping/assignment-mutations";
import { shippingErrorMessage } from "@/features/shipping/errors";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import type { Load } from "@/features/shipping/types";

const U = UI_LABELS.shipping.assignment.unassign;

/**
 * Bỏ phân xe trước khi bàn giao (hợp đồng P2 `POST loads/{id}/unassignment`; docs 09 BR-49): chuyến về PLANNED, xe và tài xế
 * rảnh lại, bắt buộc lý do. Hành động phá huỷ → `ConfirmDialog`. Backend phải re-check (chỉ chuyến ASSIGNED).
 */
export function UnassignDialog({ load, onClose }: { load: Load; onClose: () => void }) {
  const unassign = useUnassignLoad({ onSuccess: onClose });
  const [error, setError] = useState<string | null>(null);
  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => !next && !unassign.isPending && onClose()}
      title={`${U.title} ${load.code}`}
      description={U.description}
      confirmLabel={U.confirm}
      requireReason
      reasonLabel={U.reason}
      reasonMaxLength={SHIPPING_LIMITS.unassignReasonMax}
      variant="danger"
      loading={unassign.isPending}
      closeOnConfirm={false}
      error={error}
      onConfirm={(reason) => {
        const parsed = unassignmentInputSchema.safeParse({ reason });
        if (!parsed.success) {
          setError(parsed.error.issues[0]?.message ?? null);
          return;
        }
        setError(null);
        unassign.mutate(
          { loadId: load.loadId, version: load.version, reason: parsed.data.reason },
          { onError: (e) => setError(shippingErrorMessage(e)) },
        );
      }}
    />
  );
}
