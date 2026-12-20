"use client";

import { Controller } from "react-hook-form";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";

import type { Control, FieldPath } from "react-hook-form";
import type { PrintMethodForm } from "@/features/print-method/types";

export type FlagFieldName = Extract<
  FieldPath<PrintMethodForm>,
  "whiteInk" | "whiteCounts" | "whiteUnderbase" | "specialInks"
>;
export type EnumFieldName = Extract<
  FieldPath<PrintMethodForm>,
  "inkMode" | "toneMode" | "overLimitPolicy" | "taperedCupArtwork"
>;

/** Ô tick gắn react-hook-form (một cờ boolean của cách in). */
export function FlagField({
  control,
  name,
  label,
  disabled,
}: {
  control: Control<PrintMethodForm>;
  name: FlagFieldName;
  label: string;
  disabled: boolean;
}) {
  const id = `print-method-${name}`;
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <div className="flex items-center gap-2">
          <Checkbox
            id={id}
            checked={field.value}
            disabled={disabled}
            onCheckedChange={(checked) => field.onChange(checked === true)}
          />
          <Label htmlFor={id} className="text-ink-primary text-[0.8125rem] font-normal">
            {label}
          </Label>
        </div>
      )}
    />
  );
}

/** Ô chọn một giá trị enum (combobox-select, backoffice-erp-ui C19). */
export function EnumField({
  control,
  name,
  label,
  options,
  labels,
  hint,
  details,
  disabled,
}: {
  control: Control<PrintMethodForm>;
  name: EnumFieldName;
  label: string;
  options: readonly string[];
  labels: Readonly<Record<string, string>>;
  hint?: string;
  /** Dòng phụ dưới nhãn của từng lựa chọn khi danh sách mở; ô đã chọn chỉ hiện nhãn. */
  details?: Readonly<Record<string, string>>;
  disabled: boolean;
}) {
  const id = `print-method-${name}`;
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
              <SelectValue>
                {details ? (labels[field.value] ?? field.value) : undefined}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {options.map((value) => {
                const label = labels[value] ?? value;
                const detail = details?.[value];
                return (
                  <SelectItem key={value} value={value} textValue={label}>
                    {detail ? (
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate">{label}</span>
                        <span className="text-ink-tertiary truncate text-xs font-normal">
                          {detail}
                        </span>
                      </span>
                    ) : (
                      label
                    )}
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
