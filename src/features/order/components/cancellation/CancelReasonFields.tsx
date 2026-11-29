"use client";

import { Controller } from "react-hook-form";

import {
  ORDER_CANCELLATION_REASON_CODES,
  ORDER_CANCELLATION_REASON_LABELS,
  ORDER_LIMITS,
} from "@/constants";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { Textarea } from "@/components/ui/textarea";

import { FormFieldError, RequiredMark } from "../FormFieldError";

import type { UseFormReturn } from "react-hook-form";

import type { AdminCancelFormValues } from "../../form-schemas";
import type { AdminCancelOrderInput } from "../../types";

const LABEL = "text-ink-secondary text-xs font-medium";

/** Hai ô đầu của form huỷ đơn admin: mã lý do (bắt buộc) và ghi chú (bắt buộc khi lý do là OTHER). */
export function CancelReasonFields({
  form,
  reasonCode,
  noteError,
}: {
  form: UseFormReturn<AdminCancelFormValues, unknown, AdminCancelOrderInput>;
  reasonCode: AdminCancelFormValues["reasonCode"];
  noteError: string | undefined;
}) {
  const { errors } = form.formState;
  return (
    <>
      <div className="grid gap-1.5">
        <Label htmlFor="cancel-reason-code" className={LABEL}>
          Lý do huỷ <RequiredMark />
        </Label>
        <Controller
          control={form.control}
          name="reasonCode"
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={(value) => {
                field.onChange(value);
                // Ghi chú bắt buộc hay không phụ thuộc mã lý do → kiểm lại ô ghi chú ngay
                void form.trigger("note");
              }}
            >
              <SelectTrigger
                id="cancel-reason-code"
                autoFocus
                aria-required="true"
                aria-invalid={errors.reasonCode ? true : undefined}
                aria-describedby={errors.reasonCode ? "cancel-reason-code-error" : undefined}
                className="w-full"
              >
                <SelectValue placeholder="Chọn lý do huỷ" />
              </SelectTrigger>
              <SelectContent>
                {ORDER_CANCELLATION_REASON_CODES.map((code) => (
                  <SelectItem key={code} value={code}>
                    {ORDER_CANCELLATION_REASON_LABELS[code]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        <FormFieldError id="cancel-reason-code-error" message={errors.reasonCode?.message} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="cancel-note" className={LABEL}>
          Ghi chú {reasonCode === "OTHER" && <RequiredMark />}
        </Label>
        <Textarea
          id="cancel-note"
          maxLength={ORDER_LIMITS.cancelNoteMax}
          rows={3}
          aria-required={reasonCode === "OTHER" || undefined}
          aria-invalid={noteError ? true : undefined}
          aria-describedby={noteError ? "cancel-note-error" : undefined}
          {...form.register("note")}
        />
        <FormFieldError id="cancel-note-error" message={noteError} />
      </div>
    </>
  );
}
