"use client";

import { useFieldArray, useWatch } from "react-hook-form";
import { X } from "lucide-react";

import { PRINT_METHOD_PERMISSIONS, PRODUCER_PRINT_LABELS as P } from "@/constants";

import { useCan } from "@/lib/auth";
import { formatNumber } from "@/lib/format/number";

import { usePrintMethodChoices } from "@/features/producer/queries";

import { FORM_INPUT_CLASS, FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { TextField } from "@/components/shared/TextField";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";

import type { UseFormReturn } from "react-hook-form";
import type { Producer, ProducerFormValues } from "@/features/producer/types";

const NUM = `${FORM_INPUT_CLASS} tabular-nums`;

/**
 * Cách in đơn vị làm được (FE-02 §B10): mỗi dòng hai ô "Tối thiểu", "Ngày làm" (trống = theo cách in), số đang áp dụng
 * hiện mờ bên cạnh; cách in đã tắt có nhãn "Đã tắt". Danh sách rỗng = nhận mọi cách in (FE-01 luật 18).
 */
export function ProducerPrintMethods({
  form,
  producer,
}: {
  form: UseFormReturn<ProducerFormValues>;
  producer?: Producer;
}) {
  const canRead = useCan(PRINT_METHOD_PERMISSIONS.read);
  const choices = usePrintMethodChoices(canRead);
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "printMethods" });
  const picked = useWatch({ control: form.control, name: "printMethods" }) ?? [];
  const errors = form.formState.errors.printMethods;
  const declared = new Map((producer?.printMethods ?? []).map((m) => [m.id, m]));
  const active = new Map((choices.data ?? []).map((m) => [m.id, m]));
  const addable = (choices.data ?? []).filter((m) => !picked.some((p) => p.id === m.id));
  const effective = (value: number | null | undefined) =>
    P.effective(value == null ? P.notDeclared : formatNumber(value));

  // No declared row and nothing to add (no right to read the methods, still loading, all taken): no label without a
  // control. A failed load keeps its line.
  const canAdd = canRead && addable.length > 0;
  if (fields.length === 0 && !canAdd && !choices.isError) return null;

  return (
    <fieldset className="space-y-2">
      <legend className="text-ink-primary text-[0.8125rem] font-medium">{P.title}</legend>
      {fields.length === 0 && <p className="text-ink-tertiary text-xs">{P.none}</p>}
      {fields.map((field, index) => {
        // `field.id` là khoá nội bộ của useFieldArray — mã cách in nằm trong giá trị form.
        const methodId = picked[index]?.id ?? "";
        const was = declared.get(methodId);
        const now = active.get(methodId);
        const name = now?.name ?? was?.name ?? methodId;
        const inactive = !now && was != null && was.status !== "ACTIVE";
        return (
          <div
            key={field.id}
            className="border-border-default grid grid-cols-[1fr_8rem_8rem_auto] items-start gap-2 rounded-(--field-radius) border p-2"
          >
            <div className="pt-6 text-[0.8125rem]">
              <span className="text-ink-primary font-medium">{name}</span>
              {inactive && <span className="text-ink-tertiary ml-2 text-xs">{P.inactive}</span>}
            </div>
            <TextField
              label={P.minOrderQuantity}
              inputMode="numeric"
              className={NUM}
              hint={effective(was?.effectiveMinOrderQuantity ?? now?.minOrderQuantity)}
              error={errors?.[index]?.minOrderQuantity?.message}
              {...form.register(`printMethods.${index}.minOrderQuantity`)}
            />
            <TextField
              label={P.leadTimeDays}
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
              aria-label={P.remove(name)}
              onClick={() => remove(index)}
            >
              <X className="size-3.5" aria-hidden />
            </Button>
          </div>
        );
      })}
      {choices.isError && <p className="text-ink-tertiary text-xs">{P.unavailable}</p>}
      {canAdd && (
        <Select
          value=""
          onValueChange={(id) => append({ id, minOrderQuantity: "", leadTimeDays: "" })}
        >
          <SelectTrigger aria-label={P.add} className={`${FORM_SELECT_CLASS} max-w-xs`}>
            <SelectValue placeholder={P.addPlaceholder} />
          </SelectTrigger>
          <SelectContent>
            {addable.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.name} · {m.code}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </fieldset>
  );
}
