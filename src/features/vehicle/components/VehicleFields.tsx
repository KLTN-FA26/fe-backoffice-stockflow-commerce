"use client";

import { Controller, useWatch } from "react-hook-form";

import { UI_LABELS, VEHICLE_STATUS_LABELS, VEHICLE_STATUSES } from "@/constants";
import { warehouseOptionLabel } from "@/lib/references/warehouse-options";

import { vehicleTypeOptionLabel } from "@/features/vehicle/options";

import { fieldA11y, FORM_INPUT_CLASS, FormField } from "@/components/shared/FormField";
import { OptionCombobox } from "@/components/shared/OptionCombobox";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import type { UseFormReturn } from "react-hook-form";
import type { VehicleTypeOption } from "@/features/vehicle/options";
import type { VehicleFormInput, VehicleFormValues } from "@/features/vehicle/types";
import type { WarehouseOption } from "@/lib/references/warehouse-options";

const L = UI_LABELS.vehicle;
const F = L.field;
const DIRTY = { shouldDirty: true, shouldValidate: true } as const;

type Form = UseFormReturn<VehicleFormInput, unknown, VehicleFormValues>;

export interface VehicleFieldOptions {
  types: readonly VehicleTypeOption[];
  warehouses: readonly WarehouseOption[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
}

const comboText = (label: string, placeholder: string) => ({
  ariaLabel: label,
  placeholder,
  search: placeholder,
  loading: L.filter.loading,
  empty: L.filter.empty,
  failed: L.loadFailedTitle,
  retry: UI_LABELS.common.retry,
});

/** Ô của form xe. Kho khoá khi sửa — đổi kho là thao tác Chuyển kho (BR-48, chốt 10/12/2026). */
export function VehicleFields({
  form,
  editing,
  o,
}: {
  form: Form;
  editing: boolean;
  o: VehicleFieldOptions;
}) {
  const errors = form.formState.errors;
  const [typeId, warehouseId] = useWatch({
    control: form.control,
    name: ["vehicleTypeId", "warehouseId"],
  });
  const type = o.types.find((t) => t.vehicleTypeId === typeId);
  const warehouse = o.warehouses.find((w) => w.warehouseId === warehouseId);
  return (
    <>
      <FormField
        id="vehicle-plate"
        label={F.plate}
        required
        hint={L.form.plateHint}
        error={errors.plate?.message}
      >
        <Input
          {...fieldA11y("vehicle-plate", errors.plate?.message, true)}
          {...form.register("plate")}
          autoFocus
          className={`${FORM_INPUT_CLASS} font-mono uppercase`}
        />
      </FormField>
      <FormField
        id="vehicle-type"
        label={F.vehicleTypeId}
        required
        hint={L.form.typeHint}
        error={errors.vehicleTypeId?.message}
      >
        <OptionCombobox
          id="vehicle-type"
          openOnClick
          text={comboText(F.vehicleTypeId, L.form.typePlaceholder)}
          displayValue={type ? vehicleTypeOptionLabel(type) : ""}
          options={o.types.map((t) => ({
            value: t.vehicleTypeId,
            label: vehicleTypeOptionLabel(t),
            keywords: [t.code, t.name],
          }))}
          loading={o.loading}
          failed={o.failed}
          onRetry={o.onRetry}
          onSelect={(value) => form.setValue("vehicleTypeId", value, DIRTY)}
          hasError={Boolean(errors.vehicleTypeId)}
        />
      </FormField>
      <FormField
        id="vehicle-warehouse"
        label={F.warehouseId}
        required
        hint={editing ? L.form.warehouseLocked : undefined}
        error={errors.warehouseId?.message}
      >
        <OptionCombobox
          id="vehicle-warehouse"
          openOnClick
          disabled={editing}
          text={comboText(F.warehouseId, L.form.warehousePlaceholder)}
          displayValue={warehouse ? warehouseOptionLabel(warehouse) : ""}
          options={o.warehouses.map((w) => ({
            value: w.warehouseId,
            label: warehouseOptionLabel(w),
          }))}
          loading={o.loading}
          failed={o.failed}
          onRetry={o.onRetry}
          onSelect={(value) => form.setValue("warehouseId", value, DIRTY)}
          hasError={Boolean(errors.warehouseId)}
        />
      </FormField>
      <Controller
        control={form.control}
        name="status"
        render={({ field }) => (
          <SegmentedControl
            label={F.status}
            value={field.value}
            onChange={field.onChange}
            options={VEHICLE_STATUSES.map((value) => ({
              value,
              label: VEHICLE_STATUS_LABELS[value],
            }))}
          />
        )}
      />
      <FormField id="vehicle-note" label={F.note} error={errors.note?.message}>
        <Textarea
          {...fieldA11y("vehicle-note", errors.note?.message)}
          {...form.register("note")}
          rows={2}
          className={FORM_INPUT_CLASS.replace("h-9", "min-h-16")}
        />
      </FormField>
    </>
  );
}
