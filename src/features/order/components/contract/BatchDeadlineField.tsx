"use client";

import { useRef, useState } from "react";
import { Controller, useWatch } from "react-hook-form";

import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";

import { formatDeliveryWindow, isSingleDayWindow } from "@/lib/format/delivery-window";

import { DatePicker } from "@/components/shared/DatePicker";
import { fieldA11y } from "@/components/shared/FormField";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormValues } from "../../sales-contract-form";

const D = CONTRACT_DRAFTING_LABELS.deadline;

/**
 * Hạn giao của một đợt — kế hoạch 2 §B (04/12): một ngày X, "giao chậm nhất" ngày đó; chọn ngày thì `windowStart = windowEnd = X`
 * (API giữ nguyên). Hợp đồng cũ có khoảng ngày thật giữ khoảng đó cho tới khi Sale chọn một ngày. Đợt sau không có hạn
 * sớm hơn đợt trước, không ở quá khứ khi gửi (14 BR-23) — lịch chặn ngày ngoài khoảng, BE kiểm lại. Tên ô ("Hạn
 * giao") đứng ở đầu hàng của bảng, một lần cho mọi đợt.
 *
 * Ô form, không phải ô lọc: chữ gõ chưa nhận được (dở, ngoài khoảng) ở lại cùng lý do và form nhận "" — không lặng lẽ xoá
 * trắng hay quay về ngày cũ. Lưu được một đợt chưa có ngày (BE: cả hai ngày hoặc chưa có), nên editor nghe
 * `onRejectedChange` để không lưu khi ô còn hiện một ngày mà form không có.
 */
export function BatchDeadlineField({
  form,
  index,
  today,
  suggestedDay = null,
  onRejectedChange,
}: {
  form: UseFormReturn<ContractFormValues>;
  index: number;
  today: string;
  /** The day the form filled in by itself from the customer's wish: said under the box while it is still that day. */
  suggestedDay?: string | null;
  /** Chữ gõ chưa nhận được: `focus` đưa con trỏ về ô này; `null` khi hết. */
  onRejectedChange?: (focus: (() => void) | null) => void;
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
  const hint = legacy
    ? D.legacyRange(formatDeliveryWindow(start, end))
    : suggestedDay && end === suggestedDay
      ? D.asSuggested
      : null;
  const box = useRef<HTMLDivElement>(null);
  // While the field says why its text was not taken, the form's own message (about the "" it got) is not shown too.
  const [rejected, setRejected] = useState(false);
  return (
    <div ref={box} className="min-w-0">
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
            onRejectedChange={(next) => {
              setRejected(next);
              onRejectedChange?.(next ? () => box.current?.querySelector("input")?.focus() : null);
            }}
            min={earliest}
            {...fieldA11y(id, message, !!hint)}
            aria-label={D.batch(index + 1)}
          />
        )}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-ink-secondary mt-1 text-xs">
          {hint}
        </p>
      )}
      {message && !rejected && (
        <p id={`${id}-error`} className="text-danger mt-1 text-xs">
          {message}
        </p>
      )}
    </div>
  );
}
