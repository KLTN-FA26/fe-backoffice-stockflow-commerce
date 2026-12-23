"use client";

import { Controller, useWatch } from "react-hook-form";

import { PRODUCTION_LABELS, WORKSHOP_PERMISSIONS } from "@/constants";
import { useCan } from "@/lib/auth";
import { useWorkshopDirectory } from "@/lib/references/workshop-options";

import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { FormField } from "@/components/shared/FormField";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import { WorkshopsLoadFailed } from "@/components/shared/WorkshopsLoadFailed";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";

import type { UseFormReturn } from "react-hook-form";
import type { ProductionOrder, ProductionOrderEditValues } from "@/features/production-order/types";

const E = PRODUCTION_LABELS.edit;
const ID = "edit-workshop";

/**
 * Another workshop: the plate choice is no longer offered (the BE picks the plates again at the new workshop,
 * `ProductionOrderService.plates`), so a "new plates" pick goes back to the default.
 */
function resetPlateChoices(form: UseFormReturn<ProductionOrderEditValues>) {
  form.getValues("lines").forEach((line, index) => {
    if (line.plateAction !== "TRANSFER") form.setValue(`lines.${index}.plateAction`, "TRANSFER");
  });
}

/**
 * Xưởng của đơn nháp: chỉ xưởng đang dùng của chính kho nhận (ADR-0023). Không có xưởng nào khác để đổi → chỉ hiện tên.
 * Xưởng hiện tại đã ngừng dùng vẫn hiện, không chọn lại được (BE 409 WORKSHOP_INACTIVE).
 */
export function EditWorkshopField({
  form,
  order,
}: {
  form: UseFormReturn<ProductionOrderEditValues>;
  order: Pick<ProductionOrder, "workshopId" | "workshopName" | "receivingWarehouseId">;
}) {
  const { query, active, byId } = useWorkshopDirectory(useCan(WORKSHOP_PERMISSIONS.read));
  const workshopId = useWatch({ control: form.control, name: "workshopId" });
  const usable = active.filter((workshop) => workshop.warehouseId === order.receivingWarehouseId);
  if (!usable.some((workshop) => workshop.id !== order.workshopId))
    return (
      <FormField id={ID} label={E.workshop}>
        <output id={ID} className="text-ink-primary flex h-9 items-center text-sm">
          {order.workshopName}
        </output>
        {query.isError && !query.data && (
          <WorkshopsLoadFailed onRetry={() => void query.refetch()} />
        )}
      </FormField>
    );
  const current = byId(order.workshopId);
  const options = current && current.status !== "ACTIVE" ? [current, ...usable] : usable;
  const chosen = byId(workshopId);
  return (
    <Controller
      control={form.control}
      name="workshopId"
      render={({ field, fieldState }) => (
        <FormField
          id={ID}
          label={E.workshop}
          required
          hint={
            chosen && E.workshopMethods(chosen.printMethods.map((method) => method.name).join(", "))
          }
          error={fieldState.error?.message}
        >
          <Select
            value={field.value}
            onValueChange={(next) => {
              if (next !== field.value) resetPlateChoices(form);
              field.onChange(next);
            }}
          >
            <SelectTrigger id={ID} className={FORM_SELECT_CLASS}>
              <SelectValue placeholder={E.workshopPlaceholder} />
            </SelectTrigger>
            <TitledSelectContent title={E.workshop}>
              {options.map((workshop) => (
                <SelectItem
                  key={workshop.id}
                  value={workshop.id}
                  disabled={workshop.status !== "ACTIVE"}
                >
                  {workshop.name}
                </SelectItem>
              ))}
            </TitledSelectContent>
          </Select>
        </FormField>
      )}
    />
  );
}
