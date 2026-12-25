"use client";

import { Controller, useController } from "react-hook-form";

import {
  ORDER_LIMITS,
  WINDOW_CHANGE_LABELS as L,
  WINDOW_CHANGE_REASONS,
  WINDOW_CHANGE_REASON_LABELS,
} from "@/constants";
import { DatePicker } from "@/components/shared/DatePicker";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { FORM_SELECT_CLASS, FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Textarea } from "@/components/ui/textarea";

import { FormFieldError, RequiredMark } from "../FormFieldError";

import type { Control, FieldErrors, UseFormRegister } from "react-hook-form";
import type { WindowChangeFormInput, WindowChangeValues } from "../../delivery-window-schemas";

const LABEL = FIELD_LABEL_CLASS;

interface WindowChangeFieldsProps {
  control: Control<WindowChangeFormInput, unknown, WindowChangeValues>;
  register: UseFormRegister<WindowChangeFormInput>;
  errors: FieldErrors<WindowChangeFormInput>;
  /** Hôm nay `YYYY-MM-DD` (Asia/Ho_Chi_Minh) — ngày sớm nhất chọn được (BR-28). */
  today: string;
  idPrefix: string;
}

/**
 * Ô của form dời cửa sổ giao: hạn giao mới, mã lý do, ghi chú (bằng chứng: `WindowEvidenceField`). Kế hoạch 2 §B (04/12):
 * một ngày "Giao chậm nhất" X — chọn ngày thì cả hai đầu cửa sổ thành X (`windowStart = windowEnd = X`, API giữ nguyên).
 */
export function WindowChangeFields({
  control,
  register,
  errors,
  today,
  idPrefix,
}: WindowChangeFieldsProps) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const end = useController({ control, name: "windowEnd" });
  const deadlineError = errors.windowStart?.message ?? errors.windowEnd?.message;
  return (
    <>
      <div className="grid gap-1.5 sm:max-w-[13rem]">
        <Label htmlFor={id("start")} className={LABEL}>
          <span>
            {L.deadlineLabel} <RequiredMark />
          </span>
        </Label>
        <Controller
          control={control}
          name="windowStart"
          render={({ field }) => (
            <DatePicker
              id={id("start")}
              value={field.value}
              onChange={(day) => {
                field.onChange(day);
                end.field.onChange(day);
              }}
              min={today}
              aria-invalid={deadlineError ? true : undefined}
              aria-describedby={deadlineError ? id("start-error") : undefined}
            />
          )}
        />
        <FormFieldError id={id("start-error")} message={deadlineError} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={id("reason")} className={LABEL}>
          <span>
            {L.reasonLabel} <RequiredMark />
          </span>
        </Label>
        <Controller
          control={control}
          name="reasonCode"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger
                id={id("reason")}
                aria-required="true"
                aria-invalid={errors.reasonCode ? true : undefined}
                className={FORM_SELECT_CLASS}
              >
                <SelectValue placeholder={L.reasonPlaceholder} />
              </SelectTrigger>
              <SelectContent>
                {WINDOW_CHANGE_REASONS.map((code) => (
                  <SelectItem key={code} value={code}>
                    {WINDOW_CHANGE_REASON_LABELS[code]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        <FormFieldError id={id("reason-error")} message={errors.reasonCode?.message} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={id("note")} className={LABEL}>
          <span>
            {L.noteLabel} <RequiredMark />
          </span>
        </Label>
        <Textarea
          id={id("note")}
          rows={3}
          maxLength={ORDER_LIMITS.windowChangeNoteMax}
          placeholder={L.notePlaceholder}
          aria-required="true"
          aria-invalid={errors.note ? true : undefined}
          aria-describedby={errors.note ? id("note-error") : undefined}
          className={FORM_TEXTAREA_CLASS}
          {...register("note")}
        />
        <FormFieldError id={id("note-error")} message={errors.note?.message} />
      </div>
    </>
  );
}
