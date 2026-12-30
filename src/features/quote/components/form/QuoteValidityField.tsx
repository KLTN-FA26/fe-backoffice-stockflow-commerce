"use client";

import { Controller, useWatch } from "react-hook-form";
import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";

import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";

import { todayVn } from "@/features/quote/form-schemas";

import { DatePicker } from "@/components/shared/DatePicker";
import { DocumentRow } from "@/components/shared/DocumentSheet";
import { FIELD_HINT_CLASS, fieldA11y, RequiredMark } from "@/components/shared/FormField";

import type { UseFormReturn } from "react-hook-form";
import type { QuoteFormValues } from "@/features/quote/types";

const FIELD_ID = "quote-valid";

/** Ngày sau `iso` (`YYYY-MM-DD`): hiệu lực phải ở tương lai (BE, form-schemas). */
function nextDay(iso: string): string {
  return format(addDays(parseISO(iso), 1), "yyyy-MM-dd");
}

/**
 * "Hiệu lực đến", the only box of the head: the day the quote ends (dd/MM/yyyy, BO-UX-3; the form keeps `YYYY-MM-DD`)
 * and how many days that is from today (R6).
 */
export function QuoteValidityField({ form }: { form: UseFormReturn<QuoteFormValues> }) {
  const { control, formState } = form;
  const error = formState.errors.validUntil?.message;
  const today = todayVn();
  const validUntil = useWatch({ control, name: "validUntil" });
  const daysLeft = /^\d{4}-\d{2}-\d{2}$/.test(validUntil ?? "")
    ? differenceInCalendarDays(parseISO(validUntil), parseISO(today))
    : null;
  const hint =
    daysLeft !== null && daysLeft > 0
      ? QUOTE_FORM_LABELS.validity.daysLeft(daysLeft)
      : !validUntil
        ? QUOTE_FORM_LABELS.missing.field
        : null;
  return (
    <DocumentRow
      field
      label={
        <label htmlFor={FIELD_ID}>
          {D.quote.validUntil} <RequiredMark />
        </label>
      }
    >
      {/* A date box that says why its typed text was not taken says it better than the form's own line: one, not two. */}
      <div className="max-w-44 space-y-1 font-normal [&:has([data-date-reason])>[data-field-error]]:hidden">
        <Controller
          control={control}
          name="validUntil"
          render={({ field }) => (
            <DatePicker
              ref={field.ref}
              value={field.value ?? ""}
              onChange={field.onChange}
              onBlur={field.onBlur}
              min={nextDay(today)}
              {...fieldA11y(FIELD_ID, error, hint !== null)}
            />
          )}
        />
        {hint && (
          <p id={`${FIELD_ID}-hint`} className={FIELD_HINT_CLASS}>
            {hint}
          </p>
        )}
        {error && (
          <p id={`${FIELD_ID}-error`} data-field-error className="text-danger text-xs" role="alert">
            {error}
          </p>
        )}
      </div>
    </DocumentRow>
  );
}
