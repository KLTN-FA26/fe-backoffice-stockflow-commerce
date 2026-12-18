"use client";

import { COST_REQUEST_LABELS as L } from "@/constants/labels-cost-request";
import { COST_SHEET_LIMITS } from "@/constants/labels-cost-sheet";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import { costErrorMessage } from "../../errors";
import { useCancelCostRequest } from "../../mutations";

import type { CostRequest } from "../../types";

/** "Huỷ yêu cầu" (Sales; `POST /cost-requests/{id}/cancellation`, a reason 1–500). */
export function CancelCostRequestDialog({
  request,
  onClose,
}: {
  request: CostRequest;
  onClose: () => void;
}) {
  const cancel = useCancelCostRequest();
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !cancel.isPending && onClose()}
      title={L.cancelTitle}
      description={L.cancelDescription(request.sku)}
      confirmLabel={L.actions.cancel}
      variant="danger"
      requireReason
      reasonLabel={L.cancelReason}
      reasonMaxLength={COST_SHEET_LIMITS.textMax}
      closeOnConfirm={false}
      loading={cancel.isPending}
      error={cancel.error ? costErrorMessage(cancel.error) : undefined}
      onConfirm={(reason) =>
        cancel.mutate(
          { id: request.id, version: request.version, reason: (reason ?? "").trim() },
          { onSuccess: onClose },
        )
      }
    />
  );
}
