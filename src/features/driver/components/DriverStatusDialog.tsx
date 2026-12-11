"use client";

import { useState } from "react";

import { DRIVER_LIMITS, UI_LABELS } from "@/constants";

import { driverErrorMessage } from "@/features/driver/errors";
import { statusNeedsReason } from "@/features/driver/lifecycle";
import { useSetDriverStatus } from "@/features/driver/mutations";
import { driverDisplayName } from "@/features/driver/selectors";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import type { Driver } from "@/features/driver/types";

const L = UI_LABELS.driver;

/**
 * Ngưng / cho làm lại tài xế — luôn xác nhận; Ngưng là thao tác nguy hiểm (chữ đỏ) và bắt buộc lý do (BE
 * `DriverStatusRequest`, ≤ 500 ký tự). Backend phải re-check (BR-48).
 */
export function DriverStatusDialog({
  driver,
  target,
  onClose,
}: {
  driver: Driver;
  target: Driver["status"];
  onClose: () => void;
}) {
  const mutation = useSetDriverStatus();
  const [error, setError] = useState<string | null>(null);
  const needsReason = statusNeedsReason(target);
  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => !next && onClose()}
      title={`${L.confirm[target].title} ${driverDisplayName(driver)}`}
      description={L.confirm[target].description}
      variant={needsReason ? "danger" : "default"}
      requireReason={needsReason}
      reasonLabel={L.field.statusReason}
      reasonMaxLength={DRIVER_LIMITS.textMax}
      loading={mutation.isPending}
      closeOnConfirm={false}
      error={error}
      onConfirm={(reason) =>
        mutation.mutate(
          { driver, status: target, reason },
          { onSuccess: onClose, onError: (e: unknown) => setError(driverErrorMessage(e)) },
        )
      }
    />
  );
}
