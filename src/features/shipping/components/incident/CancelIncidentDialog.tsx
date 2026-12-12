"use client";

import { useState } from "react";

import { INCIDENT_MANAGE_LABELS as M, OUTCOME_CORRECTION_LIMITS } from "@/constants";
import { useCancelLoadIncident } from "@/features/shipping/delivery-record-hooks";
import { deliveryRecordErrorMessage } from "@/features/shipping/delivery-record-errors";
import { tripCartonLabels } from "@/features/shipping/delivery-record-selectors";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import type { Load, TransportIncident } from "@/features/shipping/types";

/**
 * "Huỷ sự cố" (hợp đồng P6 `POST loads/{id}/incidents/{incidentId}/cancellation`, docs 09 §4.3 bước 10): việc phá huỷ → hộp xác
 * nhận, lý do bắt buộc ≤ 500. Thùng thiếu / hư mất sự cố phủ → BE 400 DELIVERY_INCIDENT_REQUIRED (câu nêu mã thùng, hiện trong hộp).
 */
export function CancelIncidentDialog({
  load,
  incident,
  onClose,
}: {
  load: Load;
  incident: TransportIncident;
  onClose: () => void;
}) {
  const cancel = useCancelLoadIncident();
  const [error, setError] = useState<string | null>(null);
  const labels = tripCartonLabels(load);
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={M.cancelTitle}
      description={M.cancelDescription}
      confirmLabel={M.cancel}
      requireReason
      reasonLabel={M.cancelReason}
      reasonMaxLength={OUTCOME_CORRECTION_LIMITS.reasonMax}
      closeOnConfirm={false}
      loading={cancel.isPending}
      error={error}
      onConfirm={(reason) => {
        setError(null);
        cancel.mutate(
          { loadId: load.loadId, incidentId: incident.incidentId, reason: reason?.trim() ?? "" },
          {
            onSuccess: onClose,
            onError: (failure) =>
              setError(deliveryRecordErrorMessage(failure, (id) => labels.get(id))),
          },
        );
      }}
    />
  );
}
