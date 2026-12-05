"use client";

import { Controller, useWatch } from "react-hook-form";

import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";
import { formatDeliveryWindow, isSingleDayWindow } from "@/lib/format/delivery-window";
import { DatePicker } from "@/components/shared/DatePicker";
import { FIELD_LABEL_CLASS, fieldA11y } from "@/components/shared/FormField";

import { RequiredMark } from "../FormFieldError";

import { SuggestedMark } from "./SuggestedMark";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormValues } from "../../sales-contract-form";

const D = CONTRACT_DRAFTING_LABELS.deadline;

/**
 * Hạn giao của một đợt — kế hoạch 2 §B (04/12): một ngày "Giao chậm nhất" X; chọn ngày thì `windowStart = windowEnd = X`
 * (API giữ nguyên). Hợp đồng cũ có khoảng ngày thật giữ khoảng đó cho tới khi Sale chọn một ngày. Đợt sau không có hạn
 * sớm hơn đợt trước, không ở quá khứ khi gửi (14 BR-23) — lịch chặn ngày ngoài khoảng, BE kiểm lại.
 */
export function BatchDeadlineField({
  form,
  index,
  today,
  suggestedDay,
}: {
  form: UseFormReturn<ContractFormValues>;
  index: number;
  today: string;
  /** Ngày điền sẵn theo khách gợi ý (chưa ai sửa) — đánh dấu "gợi ý, kiểm lại" khi ô còn đúng ngày đó. */
  suggestedDay?: string | null;
}) {
  const { control, formState } = form;
  const [start, end, previousEnd] = useWatch({
    control,
    name: [
      `deliverySchedule.${index}.windowStart`,
      `deliverySchedule.${index}.windowEnd`,
      `deliverySchedule.${Math.max(index - 1, 0)}.windowEnd`,
    ],
  });
  const id = `batch-${index}-deadline`;
  const errors = formState.errors.deliverySchedule?.[index];
  const message = errors?.windowEnd?.message ?? errors?.windowStart?.message;
  const previous = index > 0 ? (previousEnd ?? "") : "";
  const earliest = previous > today ? previous : today;
  const legacy = !!start && !!end && !isSingleDayWindow(start, end);
  return (
    <div className="w-56 shrink-0">
      <label htmlFor={id} className={`${FIELD_LABEL_CLASS} mb-1 block whitespace-nowrap`}>
        {D.label} <RequiredMark />
        {suggestedDay && end === suggestedDay && <SuggestedMark />}
      </label>
      <Controller
        control={control}
        name={`deliverySchedule.${index}.windowEnd`}
        render={({ field }) => (
          <DatePicker
            ref={field.ref}
            value={field.value ?? ""}
            onChange={(day) => {
              field.onChange(day);
              form.setValue(`deliverySchedule.${index}.windowStart`, day, {
                shouldDirty: true,
                shouldValidate: formState.isSubmitted,
              });
            }}
            onBlur={field.onBlur}
            clearable
            min={earliest}
            {...fieldA11y(id, message, legacy)}
            aria-label={D.batch(index + 1)}
          />
        )}
      />
      {legacy && (
        <p id={`${id}-hint`} className="text-ink-tertiary mt-1 text-xs">
          {D.legacyRange(formatDeliveryWindow(start, end))}
        </p>
      )}
      {message && (
        <p id={`${id}-error`} className="text-danger mt-1 text-xs">
          {message}
        </p>
      )}
    </div>
  );
}
