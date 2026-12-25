"use client";

import { useFieldArray, useWatch } from "react-hook-form";
import { X } from "lucide-react";

import { PRINT_METHOD_PERMISSIONS, WORKSHOP_LABELS } from "@/constants";
import { useCan } from "@/lib/auth";
import { formatNumber } from "@/lib/format/number";

import { usePrintMethodChoices } from "@/features/workshop/queries";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { FORM_INPUT_CLASS, FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { TextField } from "@/components/shared/TextField";
import { Button } from "@/components/ui/button";

import type { UseFormReturn } from "react-hook-form";
import type { Workshop, WorkshopFormValues } from "@/features/workshop/types";

const M = WORKSHOP_LABELS.methods;
const NUM = `${FORM_INPUT_CLASS} tabular-nums`;

/**
 * Cách in xưởng làm được: mỗi dòng hai ô "Tối thiểu", "Ngày làm" (trống = theo cách in), số đang áp dụng hiện mờ bên
 * dưới; cách in đã tắt có nhãn "Đã tắt". Không khai cách nào = xưởng không in được gì.
 */
export function WorkshopPrintMethods({
  form,
  workshop,
}: {
  form: UseFormReturn<WorkshopFormValues>;
  workshop?: Workshop;
}) {
  const canRead = useCan(PRINT_METHOD_PERMISSIONS.read);
  const choices = usePrintMethodChoices(canRead);
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "printMethods" });
  const picked = useWatch({ control: form.control, name: "printMethods" }) ?? [];
  const errors = form.formState.errors.printMethods;
  const declared = new Map((workshop?.printMethods ?? []).map((m) => [m.id, m]));
  const active = new Map((choices.data ?? []).map((m) => [m.id, m]));
  const addable = (choices.data ?? []).filter((m) => !picked.some((p) => p.id === m.id));
  const effective = (value: number | null | undefined) =>
    M.effective(value == null ? M.notDeclared : formatNumber(value));

  return (
    <fieldset className="space-y-2">
      <legend className={FIELD_LABEL_CLASS}>{M.title}</legend>
      {fields.length === 0 && <p className="text-ink-tertiary text-xs">{M.none}</p>}
      {fields.map((field, index) => {
        // `field.id` là khoá nội bộ của useFieldArray — id cách in nằm trong giá trị form.
        const methodId = picked[index]?.id ?? "";
        const was = declared.get(methodId);
        const now = active.get(methodId);
        const name = now?.name ?? was?.name ?? "";
        return (
          <div
            key={field.id}
            className="border-border-default grid grid-cols-[1fr_8rem_8rem_auto] items-start gap-2 rounded-(--field-radius) border p-2"
          >
            <div className="pt-6 text-[0.8125rem]">
              <span className="text-ink-primary font-medium">{name}</span>
              {!now && was != null && was.status !== "ACTIVE" && (
                <span className="text-ink-tertiary ml-2 text-xs">{M.inactive}</span>
              )}
            </div>
            <TextField
              label={M.minOrderQuantity}
              inputMode="numeric"
              className={NUM}
              hint={effective(was?.effectiveMinOrderQuantity ?? now?.minOrderQuantity)}
              error={errors?.[index]?.minOrderQuantity?.message}
              {...form.register(`printMethods.${index}.minOrderQuantity`)}
            />
            <TextField
              label={M.leadTimeDays}
              inputMode="numeric"
              className={NUM}
              hint={effective(was?.effectiveLeadTimeDays ?? now?.leadTimeDays)}
              error={errors?.[index]?.leadTimeDays?.message}
              {...form.register(`printMethods.${index}.leadTimeDays`)}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="mt-6"
              aria-label={M.remove(name)}
              onClick={() => remove(index)}
            >
              <X className="size-3.5" aria-hidden />
            </Button>
          </div>
        );
      })}
      {(choices.isError || !canRead) && (
        <p className="text-ink-tertiary text-xs">{M.unavailable}</p>
      )}
      {canRead && addable.length > 0 && (
        <Select
          value=""
          onValueChange={(id) => append({ id, minOrderQuantity: "", leadTimeDays: "" })}
        >
          <SelectTrigger aria-label={M.add} className={`${FORM_SELECT_CLASS} max-w-xs`}>
            <SelectValue placeholder={M.addPlaceholder} />
          </SelectTrigger>
          <SelectContent>
            {addable.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </fieldset>
  );
}
