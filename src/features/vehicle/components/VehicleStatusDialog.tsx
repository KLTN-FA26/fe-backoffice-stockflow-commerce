"use client";

import { useState } from "react";

import { UI_LABELS, VEHICLE_STATUS } from "@/constants";

import { vehicleErrorMessage } from "@/features/vehicle/errors";
import { useSetVehicleStatus } from "@/features/vehicle/mutations";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import type { Vehicle } from "@/features/vehicle/types";

const C = UI_LABELS.vehicle.confirm;

/** Đổi trạng thái xe — luôn xác nhận; Ngưng là thao tác nguy hiểm (chữ đỏ). Backend phải re-check (BR-48). */
export function VehicleStatusDialog({
  vehicle,
  target,
  onClose,
}: {
  vehicle: Vehicle;
  target: Vehicle["status"];
  onClose: () => void;
}) {
  const mutation = useSetVehicleStatus();
  const [error, setError] = useState<string | null>(null);
  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => !next && onClose()}
      title={`${C[target].title} ${vehicle.plate}`}
      description={C[target].description}
      variant={target === VEHICLE_STATUS.INACTIVE ? "danger" : "default"}
      loading={mutation.isPending}
      closeOnConfirm={false}
      error={error}
      onConfirm={() =>
        mutation.mutate(
          { vehicle, status: target },
          { onSuccess: onClose, onError: (e: unknown) => setError(vehicleErrorMessage(e)) },
        )
      }
    />
  );
}
