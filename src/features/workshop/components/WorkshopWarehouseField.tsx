"use client";

import { Controller } from "react-hook-form";

import { WORKSHOP_LABELS } from "@/constants";
import { useWarehouseChoices } from "@/lib/references/warehouse-choices";
import { warehouseOptionLabel } from "@/lib/references/warehouse-options";

import { warehouseLabelOf } from "@/features/workshop/selectors";

import { FORM_INPUT_CLASS, FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { fieldA11y, FormField } from "@/components/shared/FormField";
import { FormSelect } from "@/components/shared/FormSelect";
import {
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { Input } from "@/components/ui/input";

import type { UseFormReturn } from "react-hook-form";
import type { Workshop, WorkshopFormValues } from "@/features/workshop/types";

const F = WORKSHOP_LABELS.form;
const ID = "workshop-warehouse";

/** Kho của xưởng: chọn khi thêm, chỉ xem khi sửa (xưởng không đổi kho). */
export function WorkshopWarehouseField({
  form,
  workshop,
}: {
  form: UseFormReturn<WorkshopFormValues>;
  workshop?: Workshop;
}) {
  if (workshop) {
    return (
      <FormField id={ID} label={F.warehouse}>
        <Input id={ID} value={warehouseLabelOf(workshop)} disabled className={FORM_INPUT_CLASS} />
      </FormField>
    );
  }
  return <WarehousePicker form={form} />;
}

function WarehousePicker({ form }: { form: UseFormReturn<WorkshopFormValues> }) {
  const { warehouses, unavailable } = useWarehouseChoices();
  const error =
    form.formState.errors.warehouseId?.message ??
    (unavailable ? F.warehouseUnavailable : undefined);
  return (
    <Controller
      control={form.control}
      name="warehouseId"
      render={({ field }) => (
        <FormField id={ID} label={F.warehouse} required error={error}>
          <FormSelect value={field.value} onValueChange={field.onChange}>
            <SelectTrigger {...fieldA11y(ID, error)} className={FORM_SELECT_CLASS}>
              <SelectValue placeholder={F.warehousePlaceholder} />
            </SelectTrigger>
            <SelectContent>
              {warehouses.map((warehouse) => (
                <SelectItem key={warehouse.warehouseId} value={warehouse.warehouseId}>
                  {warehouseOptionLabel(warehouse)}
                </SelectItem>
              ))}
            </SelectContent>
          </FormSelect>
        </FormField>
      )}
    />
  );
}
