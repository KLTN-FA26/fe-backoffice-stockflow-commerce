"use client";

import { Controller, useWatch } from "react-hook-form";

import { PRODUCTION_LABELS } from "@/constants";
import { useProducerDirectory } from "@/lib/references/producer-options";

import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { FormField } from "@/components/shared/FormField";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";

import type { UseFormReturn } from "react-hook-form";
import type { ProductionOrderEditValues } from "@/features/production-order/types";

const E = PRODUCTION_LABELS.edit;

/**
 * Another producer: the plate choice is no longer offered (the BE picks the plates again at the new producer,
 * `ProductionOrderService.plates`), so a "new plates" pick and its cost go back to the default, never left to block
 * "Lưu" with an error the hidden cell cannot show.
 */
function resetPlateChoices(form: UseFormReturn<ProductionOrderEditValues>) {
  form.getValues("lines").forEach((line, index) => {
    if (line.plateAction === "TRANSFER" && line.plateCost === "") return;
    form.setValue(`lines.${index}.plateAction`, "TRANSFER");
    form.setValue(`lines.${index}.plateCost`, "");
    form.clearErrors(`lines.${index}.plateCost`);
  });
}

/**
 * Đơn vị sản xuất của đơn nháp. Đơn theo phương án đã khoá (HOP-DONG-API 18/12 §8.4): chỉ đọc, form vẫn gửi đơn vị hiện
 * tại (BE trả 409 PRODUCTION_ORDER_PRODUCER_FROM_ROUTE nếu khác). Đơn khác: chọn trong đơn vị đang dùng.
 */
export function EditProducerField({
  form,
  fromRoute,
  routeLabel,
}: {
  form: UseFormReturn<ProductionOrderEditValues>;
  fromRoute: boolean;
  routeLabel?: string | null;
}) {
  const { active, byId } = useProducerDirectory(!fromRoute);
  const producerId = useWatch({ control: form.control, name: "producerId" });
  if (fromRoute) {
    return (
      <FormField id="edit-producer" label={E.producer} hint={E.producerFromRoute}>
        <p id="edit-producer" className="text-ink-primary py-1.5 text-sm">
          {routeLabel ?? producerId}
        </p>
      </FormField>
    );
  }
  // Đơn vị hiện tại có thể đã ngừng dùng: vẫn hiện để không mất giá trị, nhưng chỉ đơn vị ACTIVE chọn mới được
  const current = byId(producerId);
  const options = current && current.status !== "ACTIVE" ? [current, ...active] : active;
  return (
    <Controller
      control={form.control}
      name="producerId"
      render={({ field }) => (
        <FormField
          id="edit-producer"
          label={E.producer}
          required
          error={form.formState.errors.producerId?.message}
        >
          <Select
            value={field.value}
            onValueChange={(next) => {
              if (next !== field.value) resetPlateChoices(form);
              field.onChange(next);
            }}
          >
            <SelectTrigger id="edit-producer" className={FORM_SELECT_CLASS}>
              <SelectValue placeholder={E.producerPlaceholder} />
            </SelectTrigger>
            <TitledSelectContent title={E.producer}>
              {options.map((producer) => (
                <SelectItem
                  key={producer.id}
                  value={producer.id}
                  disabled={producer.status !== "ACTIVE"}
                >
                  {producer.code} · {producer.name}
                </SelectItem>
              ))}
            </TitledSelectContent>
          </Select>
        </FormField>
      )}
    />
  );
}
