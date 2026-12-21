"use client";

import { Controller } from "react-hook-form";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { Label } from "@/components/ui/label";

import type { Control } from "react-hook-form";
import type { MaterialForm } from "@/features/print-method/schemas-material";

/** Ô chọn một của form chất liệu (hình dạng, nền); `details` là dòng phụ dưới nhãn khi danh sách mở. */
export function MaterialChoiceField({
  control,
  name,
  label,
  options,
  labels,
  details,
  hint,
  disabled = false,
}: {
  control: Control<MaterialForm>;
  name: "shape" | "tone";
  label: string;
  options: readonly string[];
  labels: Readonly<Record<string, string>>;
  details?: Readonly<Record<string, string>>;
  hint?: string;
  disabled?: boolean;
}) {
  const id = `print-material-${name}`;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className={FIELD_LABEL_CLASS}>
        {label}
      </Label>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
            <SelectTrigger id={id} className={FORM_SELECT_CLASS}>
              <SelectValue>{labels[field.value] ?? field.value}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {options.map((value) => {
                const text = labels[value] ?? value;
                const detail = details?.[value];
                return (
                  <SelectItem key={value} value={value} textValue={text}>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">{text}</span>
                      {detail && (
                        <span className="text-ink-tertiary truncate text-xs font-normal">
                          {detail}
                        </span>
                      )}
                    </span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        )}
      />
      {hint && <p className="text-ink-tertiary text-xs">{hint}</p>}
    </div>
  );
}
