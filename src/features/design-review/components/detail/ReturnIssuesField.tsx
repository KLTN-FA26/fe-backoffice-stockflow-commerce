"use client";

import { Plus, X } from "lucide-react";
import { Controller, useFieldArray } from "react-hook-form";

import {
  DESIGN_ISSUE_RULE_LABELS,
  DESIGN_ISSUE_RULES,
  DESIGN_RETURN_LABELS as R,
  DESIGN_RETURN_LIMITS,
  DESIGN_SURFACE_LABELS,
  DESIGN_SURFACES,
} from "@/constants";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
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

import type { Control, FieldErrors, UseFormRegister } from "react-hook-form";
import type { DesignReturnForm } from "@/features/design-review/schemas-return";

/** Giá trị đại diện cho "Toàn bản" trong ô chọn (form giữ chuỗi rỗng = không gửi `surfaceCode`). */
const ANY_SURFACE = "ANY";

/**
 * Danh sách lỗi theo mặt in khi trả lại (FE-02 §B6 `issues[]`, tối đa 50): mỗi dòng loại lỗi + mặt in + ghi chú.
 * Thêm / bỏ dòng tự do; lỗi BE trả theo `issues[i].<trường>` đã được hộp thoại đặt về đúng ô.
 */
export function ReturnIssuesField({
  control,
  register,
  errors,
  disabled,
}: {
  control: Control<DesignReturnForm>;
  register: UseFormRegister<DesignReturnForm>;
  errors: FieldErrors<DesignReturnForm>;
  disabled: boolean;
}) {
  const { fields, append, remove } = useFieldArray({ control, name: "issues" });
  const full = fields.length >= DESIGN_RETURN_LIMITS.issuesMax;

  return (
    <fieldset disabled={disabled} className="space-y-2">
      <legend className={FIELD_LABEL_CLASS}>{R.issuesTitle}</legend>
      <p className="text-ink-tertiary text-xs">{R.issuesHint}</p>
      {fields.map((field, index) => {
        const rowErrors = errors.issues?.[index];
        return (
          <div
            key={field.id}
            className="border-border-default grid grid-cols-[1fr_9rem_auto] items-start gap-2 rounded-(--field-radius) border p-2"
          >
            <Controller
              control={control}
              name={`issues.${index}.rule`}
              render={({ field: rule }) => (
                <div className="space-y-1">
                  <Select value={rule.value} onValueChange={rule.onChange}>
                    <SelectTrigger
                      aria-label={`${R.rule} ${index + 1}`}
                      aria-invalid={rowErrors?.rule ? true : undefined}
                      className={FORM_SELECT_CLASS}
                    >
                      <SelectValue placeholder={R.rule} />
                    </SelectTrigger>
                    <SelectContent>
                      {DESIGN_ISSUE_RULES.map((code) => (
                        <SelectItem key={code} value={code}>
                          {DESIGN_ISSUE_RULE_LABELS[code]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {rowErrors?.rule?.message && (
                    <p role="alert" className="text-danger text-xs">
                      {rowErrors.rule.message}
                    </p>
                  )}
                </div>
              )}
            />
            <Controller
              control={control}
              name={`issues.${index}.surfaceCode`}
              render={({ field: surface }) => (
                <Select
                  value={surface.value || ANY_SURFACE}
                  onValueChange={(value) => surface.onChange(value === ANY_SURFACE ? "" : value)}
                >
                  <SelectTrigger
                    aria-label={`${R.surface} ${index + 1}`}
                    className={FORM_SELECT_CLASS}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ANY_SURFACE}>{R.surfaceAny}</SelectItem>
                    {DESIGN_SURFACES.map((code) => (
                      <SelectItem key={code} value={code}>
                        {DESIGN_SURFACE_LABELS[code]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={R.removeIssue(index + 1)}
              onClick={() => remove(index)}
            >
              <X className="size-3.5" aria-hidden />
            </Button>
            <div className="col-span-3">
              <TextField
                label={R.issueNote}
                className={FORM_INPUT_CLASS}
                maxLength={DESIGN_RETURN_LIMITS.issueNoteMax}
                error={rowErrors?.note?.message}
                {...register(`issues.${index}.note`)}
              />
            </div>
          </div>
        );
      })}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-1.5"
        disabled={full}
        onClick={() => append({ rule: "OTHER", surfaceCode: "", note: "" })}
      >
        <Plus className="text-dot-info size-3.5" aria-hidden />
        {R.addIssue}
      </Button>
      {full && (
        <p className="text-ink-tertiary text-xs">{R.issuesFull(DESIGN_RETURN_LIMITS.issuesMax)}</p>
      )}
    </fieldset>
  );
}
