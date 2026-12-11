"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { UI_LABELS } from "@/constants";
import { warehouseOptionLabel } from "@/lib/references/warehouse-options";

import { vehicleErrorMessage } from "@/features/vehicle/errors";
import { vehicleTransferSchema } from "@/features/vehicle/input-schemas";
import { useTransferVehicle } from "@/features/vehicle/mutations";

import { fieldA11y, FORM_INPUT_CLASS, FormField } from "@/components/shared/FormField";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { OptionCombobox } from "@/components/shared/OptionCombobox";
import { Textarea } from "@/components/ui/textarea";

import type { Vehicle, VehicleTransferInput } from "@/features/vehicle/types";
import type { WarehouseOption } from "@/lib/references/warehouse-options";

const L = UI_LABELS.vehicle;
const T = L.transferForm;

/**
 * Chuyển xe sang kho khác một bước (chốt 10/12/2026): Quản lý kho của kho hiện tại chọn kho đích (mọi kho đang hoạt
 * động, kể cả kho mình không quản lý) và ghi lý do; xe thuộc kho đích ngay, giữ trạng thái. Backend phải re-check.
 */
export function VehicleTransferDialog({
  vehicle,
  warehouses,
  onClose,
}: {
  vehicle: Vehicle;
  /** Kho đang hoạt động (đã bỏ kho hiện tại). */
  warehouses: readonly WarehouseOption[];
  onClose: () => void;
}) {
  const mutation = useTransferVehicle();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<VehicleTransferInput>({
    resolver: zodResolver(vehicleTransferSchema(vehicle.warehouseId)),
    mode: "onChange",
    defaultValues: { toWarehouseId: "", reason: "" },
  });
  const toId = useWatch({ control: form.control, name: "toWarehouseId" });
  const to = warehouses.find((w) => w.warehouseId === toId);
  const errors = form.formState.errors;
  const submit = form.handleSubmit((values) =>
    mutation.mutate(
      { vehicle, toWarehouseId: values.toWarehouseId, reason: values.reason },
      { onSuccess: onClose, onError: (e: unknown) => setError(vehicleErrorMessage(e)) },
    ),
  );
  const from = [vehicle.warehouseCode, vehicle.warehouseName].filter(Boolean).join(" · ");
  return (
    <FormDialog open onOpenChange={(next) => !next && onClose()}>
      <FormDialogBody
        title={`${T.title} — ${vehicle.plate}`}
        description={T.description}
        submitLabel={T.submit}
        canSubmit={form.formState.isValid}
        isPending={mutation.isPending}
        error={error}
        onSubmit={() => void submit()}
        onCancel={onClose}
      >
        <p className="text-ink-secondary text-[0.8125rem]">
          {T.from}: <span className="text-ink-primary font-medium">{from}</span>
        </p>
        <FormField
          id="vehicle-to"
          label={L.field.toWarehouseId}
          required
          error={errors.toWarehouseId?.message}
        >
          <OptionCombobox
            id="vehicle-to"
            openOnClick
            text={{
              ariaLabel: L.field.toWarehouseId,
              placeholder: L.form.warehousePlaceholder,
              search: L.filter.warehouseSearch,
              loading: L.filter.loading,
              empty: L.filter.empty,
              failed: L.loadFailedTitle,
              retry: UI_LABELS.common.retry,
            }}
            displayValue={to ? warehouseOptionLabel(to) : ""}
            options={warehouses.map((w) => ({
              value: w.warehouseId,
              label: warehouseOptionLabel(w),
            }))}
            onSelect={(value) =>
              form.setValue("toWarehouseId", value, { shouldDirty: true, shouldValidate: true })
            }
            hasError={Boolean(errors.toWarehouseId)}
          />
        </FormField>
        <FormField
          id="vehicle-reason"
          label={L.field.reason}
          required
          error={errors.reason?.message}
        >
          <Textarea
            {...fieldA11y("vehicle-reason", errors.reason?.message)}
            {...form.register("reason")}
            rows={3}
            className={FORM_INPUT_CLASS.replace("h-9", "min-h-20")}
          />
        </FormField>
      </FormDialogBody>
    </FormDialog>
  );
}
