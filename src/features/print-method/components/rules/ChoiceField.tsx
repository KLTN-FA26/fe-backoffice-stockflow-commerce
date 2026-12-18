"use client";

import { Controller } from "react-hook-form";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";

import type { Control } from "react-hook-form";
import type { VariantRuleForm } from "@/features/print-method/schemas-rules";

/** Giá trị đại diện cho lựa chọn rỗng (ô chọn không nhận chuỗi rỗng làm giá trị mục). */
const EMPTY = "__none__";

/** Ô chọn một giá trị của form ngoại lệ (combobox-select, backoffice-erp-ui C19). */
export function ChoiceField({
  control,
  name,
  label,
  options,
  disabled,
  error,
}: {
  control: Control<VariantRuleForm>;
  name: "printMethodId" | "printLayout" | "seamMode";
  label: string;
  options: readonly { value: string; label: string }[];
  disabled?: boolean;
  error?: string;
}) {
  const id = `print-rule-${name}`;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className={FIELD_LABEL_CLASS}>
        {label}
      </Label>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Select
            value={field.value || EMPTY}
            onValueChange={(value) => field.onChange(value === EMPTY ? "" : value)}
            disabled={disabled}
          >
            <SelectTrigger
              id={id}
              className={FORM_SELECT_CLASS}
              aria-invalid={error ? true : undefined}
            >
              <SelectValue placeholder={label} />
            </SelectTrigger>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option.value || EMPTY} value={option.value || EMPTY}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
      {error && (
        <p role="alert" className="text-danger text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
