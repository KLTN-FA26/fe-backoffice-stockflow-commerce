"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { UI_LABELS, VEHICLE_STATUS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { vehicleErrorMessage, vehicleFieldMessage } from "@/features/vehicle/errors";
import { vehicleFormSchema } from "@/features/vehicle/input-schemas";
import { useCreateVehicle, useUpdateVehicle } from "@/features/vehicle/mutations";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { VehicleFields } from "./VehicleFields";

import type { VehicleFieldOptions } from "./VehicleFields";
import type { Vehicle, VehicleFormInput, VehicleFormValues } from "@/features/vehicle/types";

const F = UI_LABELS.vehicle.form;
const SERVER_FIELDS = ["plate", "vehicleTypeId", "warehouseId", "status", "note"] as const;

const valuesOf = (v: Vehicle): VehicleFormInput => ({
  plate: v.plate,
  vehicleTypeId: v.vehicleTypeId,
  warehouseId: v.warehouseId,
  status: v.status,
  note: v.note ?? "",
});

/**
 * Khai báo hoặc sửa xe (BE `POST` / `PUT /fulfillment/vehicles`, docs 09 BR-48). Kho mặc định là kho đang lọc (hoặc kho
 * duy nhất được chọn); khi sửa kho khoá. Lỗi BE map về đúng ô; form giữ phần đã nhập.
 */
export function VehicleFormDialog({
  vehicle,
  defaultWarehouseId,
  options,
  onClose,
}: {
  vehicle?: Vehicle;
  defaultWarehouseId?: string;
  options: VehicleFieldOptions;
  onClose: () => void;
}) {
  const create = useCreateVehicle();
  const update = useUpdateVehicle();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<VehicleFormInput, unknown, VehicleFormValues>({
    resolver: zodResolver(vehicleFormSchema),
    mode: "onChange",
    defaultValues: vehicle
      ? valuesOf(vehicle)
      : {
          plate: "",
          vehicleTypeId: "",
          warehouseId:
            defaultWarehouseId ??
            (options.warehouses.length === 1 ? options.warehouses[0]?.warehouseId : "") ??
            "",
          status: VEHICLE_STATUS.AVAILABLE,
          note: "",
        },
  });

  const submit = form.handleSubmit((body) => {
    setServerError(null);
    const handlers = {
      onSuccess: () => onClose(),
      onError: (error: unknown) => {
        setServerError(vehicleErrorMessage(error));
        if (!(error instanceof ApiError)) return;
        for (const name of SERVER_FIELDS) {
          const message = vehicleFieldMessage(error, name);
          if (message) form.setError(name, { type: "server", message });
        }
      },
    };
    if (vehicle)
      update.mutate({ vehicleId: vehicle.vehicleId, version: vehicle.version, body }, handlers);
    else create.mutate(body, handlers);
  });

  return (
    <FormDialog open onOpenChange={(next) => !next && onClose()}>
      <FormDialogBody
        title={vehicle ? `${F.editTitle} ${vehicle.plate}` : F.createTitle}
        submitLabel={vehicle ? F.submitEdit : F.submitCreate}
        canSubmit={form.formState.isValid}
        isPending={create.isPending || update.isPending}
        error={serverError}
        onSubmit={() => void submit()}
        onCancel={onClose}
      >
        <VehicleFields form={form} editing={Boolean(vehicle)} o={options} />
      </FormDialogBody>
    </FormDialog>
  );
}
