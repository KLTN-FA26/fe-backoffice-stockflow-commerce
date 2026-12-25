"use client";

import { Controller, useWatch } from "react-hook-form";

import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { FORM_INPUT_CLASS, fieldA11y } from "@/components/shared/FormField";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { FormSelect } from "@/components/shared/FormSelect";
import { SelectItem, SelectTrigger, SelectValue } from "@/components/shared/combobox-select";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import { Input } from "@/components/ui/input";

import { DEFAULT_ON_SIGNING_DUE_DAYS } from "../../sales-contract-form";
import { dueRuleText } from "../../sales-contract-rules";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormValues } from "../../sales-contract-form";

const P = ORDER_CONTRACT_LABELS.plan;
/** A select item has no empty value: stands for "no batch". */
const NO_BATCH = "none";

/** A field's error under it, with the id `fieldA11y` points at. */
export function PlanFieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={`${id}-error`} className="text-danger mt-1 text-xs">
      {message}
    </p>
  ) : null;
}

/** When an installment falls due: the number of days and the delivery batch, and under the two the rule they make. */
export function PaymentPlanDueFields({
  form,
  index,
  batchCount,
  labelClass,
}: {
  form: UseFormReturn<ContractFormValues>;
  index: number;
  batchCount: number;
  labelClass: string;
}) {
  const { register, formState, control } = form;
  const e = formState.errors.paymentPlan?.[index];
  const [milestone, dueDays, batchSeq] = useWatch({
    control,
    name: [
      `paymentPlan.${index}.milestone`,
      `paymentPlan.${index}.dueDays`,
      `paymentPlan.${index}.deliveryBatchSeq`,
    ],
  });
  const id = (field: string) => `plan-${index}-${field}`;
  const n = index + 1;
  return (
    <div className="col-span-2 min-w-0 sm:col-span-1">
      <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-start gap-3">
        <div className="min-w-0">
          <label htmlFor={id("days")} className={labelClass}>
            {P.days}
          </label>
          <Input
            {...register(`paymentPlan.${index}.dueDays`)}
            {...fieldA11y(id("days"), e?.dueDays?.message, true)}
            aria-label={`Đợt ${n} — số ngày`}
            placeholder={milestone === "ON_SIGNING" ? String(DEFAULT_ON_SIGNING_DUE_DAYS) : "—"}
            disabled={milestone === "BEFORE_DELIVERY"}
            inputMode="numeric"
            className={`${FORM_INPUT_CLASS} text-right tabular-nums`}
          />
          <PlanFieldError id={id("days")} message={e?.dueDays?.message} />
        </div>
        <div className="min-w-0">
          <label htmlFor={id("batch")} className={labelClass}>
            {P.batch}
          </label>
          <Controller
            control={control}
            name={`paymentPlan.${index}.deliveryBatchSeq`}
            render={({ field }) => (
              <FormSelect
                // A select item has no empty value: "none" stands for "not tied to a batch" (the form keeps "").
                value={field.value || NO_BATCH}
                onValueChange={(value) => field.onChange(value === NO_BATCH ? "" : value)}
                disabled={milestone === "ON_SIGNING"}
              >
                <SelectTrigger
                  {...fieldA11y(id("batch"), e?.deliveryBatchSeq?.message)}
                  aria-label={`Đợt ${n} — đợt giao`}
                  className={FORM_SELECT_CLASS}
                >
                  <SelectValue />
                </SelectTrigger>
                <TitledSelectContent title={P.batch}>
                  <SelectItem value={NO_BATCH}>—</SelectItem>
                  {Array.from({ length: batchCount }).map((_, seq) => (
                    <SelectItem key={seq} value={String(seq + 1)}>
                      Đợt giao {seq + 1}
                    </SelectItem>
                  ))}
                </TitledSelectContent>
              </FormSelect>
            )}
          />
          <PlanFieldError id={id("batch")} message={e?.deliveryBatchSeq?.message} />
        </div>
      </div>
      <p id={`${id("days")}-hint`} className="text-ink-secondary mt-1 text-xs">
        {dueRuleText({ milestone, dueDays, deliveryBatchSeq: batchSeq })}
      </p>
    </div>
  );
}
