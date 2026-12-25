"use client";

import { Controller } from "react-hook-form";

import { MARGIN_POLICY_LABELS as L } from "@/constants/labels-margin-policy";
import { MARGIN_PRICE_STEPS } from "@/constants/margin-policy";

import { formatMoney } from "@/lib/format/money";

import {
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { fieldA11y, FormField } from "@/components/shared/FormField";
import { FormSelect } from "@/components/shared/FormSelect";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";

import { PolicyField } from "./PolicyField";

import type { UseFormReturn } from "react-hook-form";
import type { DefaultForm, DefaultFormOutput } from "../types";

const DAY = L.unitDay;
const HOUR = L.unitHour;

/** The fields of layer (a): the company's pair, the price step and the settings of the cost flow. */
export function DefaultPolicyFields({
  form,
}: {
  form: UseFormReturn<DefaultForm, unknown, DefaultFormOutput>;
}) {
  const e = form.formState.errors;
  const field = (name: keyof DefaultForm) => form.register(name);
  return (
    <div className="grid grid-cols-2 gap-3">
      <PolicyField
        id="margin-min"
        label={L.min}
        required
        suffix="%"
        decimal
        registration={field("minMarkupPercent")}
        error={e.minMarkupPercent?.message}
      />
      <PolicyField
        id="margin-target"
        label={L.target}
        required
        suffix="%"
        decimal
        registration={field("targetMarkupPercent")}
        error={e.targetMarkupPercent?.message}
      />
      <FormField id="margin-step" label={L.step} required error={e.suggestedPriceStep?.message}>
        <Controller
          control={form.control}
          name="suggestedPriceStep"
          render={({ field: step }) => (
            <FormSelect value={step.value} onValueChange={step.onChange}>
              <SelectTrigger
                {...fieldA11y("margin-step", e.suggestedPriceStep?.message)}
                className={FORM_SELECT_CLASS}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MARGIN_PRICE_STEPS.map((s) => (
                  <SelectItem key={s} value={String(s)}>
                    {formatMoney(s, "VND")}
                  </SelectItem>
                ))}
              </SelectContent>
            </FormSelect>
          )}
        />
      </FormField>
      <PolicyField
        id="margin-digest"
        label={L.digest}
        required
        placeholder="08:00"
        registration={field("costDigestTime")}
        error={e.costDigestTime?.message}
      />
      <PolicyField
        id="margin-validity"
        label={L.validity}
        required
        suffix={DAY}
        registration={field("costValidityDays")}
        error={e.costValidityDays?.message}
      />
      <PolicyField
        id="margin-notice"
        label={L.notice}
        required
        suffix={DAY}
        registration={field("costExpiryNoticeDays")}
        error={e.costExpiryNoticeDays?.message}
      />
      <PolicyField
        id="margin-cost-due"
        label={L.costDue}
        required
        suffix={HOUR}
        registration={field("costRequestDueHours")}
        error={e.costRequestDueHours?.message}
      />
      <PolicyField
        id="margin-review-due"
        label={L.reviewDue}
        required
        suffix={HOUR}
        registration={field("priceReviewDueHours")}
        error={e.priceReviewDueHours?.message}
      />
    </div>
  );
}
