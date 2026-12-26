"use client";

import { Controller } from "react-hook-form";

import { DESIGN_RETURN_LABELS as R } from "@/constants";

import { layoutName } from "@/lib/domain/print-layout";

import { usePrintChoices } from "@/features/design-review/print-choices";
import { SUGGESTION_SEPARATOR } from "@/features/design-review/schemas-return";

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
import type { DesignReturnForm } from "@/features/design-review/schemas-return";

const NONE = "NONE";
const FIELD_ID = "return-suggestion";

/**
 * Cách in đề xuất khi trả lại (FE-01 luật 2): chỉ các lựa chọn mẫu của bản đang cho (BE từ chối cặp khác). Đọc lựa chọn
 * không được hoặc mẫu không có lựa chọn nào → nói rõ, vẫn trả lại được.
 */
export function ReturnSuggestionField({
  control,
  sku,
  templateCode,
}: {
  control: Control<DesignReturnForm>;
  sku: string | null | undefined;
  templateCode: string | null | undefined;
}) {
  const choices = usePrintChoices(sku, templateCode, true);
  if (!sku || !templateCode) return null;
  if (choices.isPending) return <p className="text-ink-tertiary text-xs">{R.suggestionLoading}</p>;
  if (choices.isError || choices.data.options.length === 0)
    return <p className="text-ink-tertiary text-xs">{R.suggestionUnavailable}</p>;
  const { shape, options } = choices.data;

  return (
    <div className="space-y-1">
      <Label htmlFor={FIELD_ID} className={FIELD_LABEL_CLASS}>
        {R.suggestion}
      </Label>
      <Controller
        control={control}
        name="suggestion"
        render={({ field }) => (
          <Select
            value={field.value || NONE}
            onValueChange={(value) => field.onChange(value === NONE ? "" : value)}
          >
            <SelectTrigger id={FIELD_ID} className={FORM_SELECT_CLASS}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>{R.suggestionNone}</SelectItem>
              {options.map((option) => {
                const value = `${option.methodCode}${SUGGESTION_SEPARATOR}${option.printLayout}`;
                return (
                  <SelectItem key={value} value={value}>
                    {option.methodName} · {layoutName(shape, option.printLayout)}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        )}
      />
      <p className="text-ink-tertiary text-xs">{R.suggestionHint}</p>
    </div>
  );
}
