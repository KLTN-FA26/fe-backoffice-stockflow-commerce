"use client";

import { Controller } from "react-hook-form";

import { PRINT_SHAPE_LABELS, PRINT_SHAPES, PRINT_TYPE_LABELS as T } from "@/constants";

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
import type { ProductTypeForm } from "@/features/print-method/schemas-product-type";

const ID = "print-type-shape";

/** Hình dạng Ly / Túi / Hộp — chỉ chọn khi tạo (BE bỏ qua `shape` khi sửa). */
export function ShapeField({
  control,
  disabled,
}: {
  control: Control<ProductTypeForm>;
  disabled: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={ID} className={FIELD_LABEL_CLASS}>
        {T.shape}
      </Label>
      <Controller
        control={control}
        name="shape"
        render={({ field }) => (
          <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
            <SelectTrigger id={ID} className={FORM_SELECT_CLASS}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRINT_SHAPES.map((shape) => (
                <SelectItem key={shape} value={shape}>
                  {PRINT_SHAPE_LABELS[shape]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
      {disabled && <p className="text-ink-tertiary text-xs">{T.shapeHint}</p>}
    </div>
  );
}
