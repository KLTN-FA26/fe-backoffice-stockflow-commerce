"use client";

import { Controller, useWatch } from "react-hook-form";

import { CONTRACT_FORM_LABELS } from "@/constants/labels-contract-form";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { SelectItem, SelectTrigger, SelectValue } from "@/components/shared/combobox-select";
import { DOC_CELL } from "@/components/shared/DocumentTable";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { FORM_INPUT_CLASS, fieldA11y } from "@/components/shared/FormField";
import { FormSelect } from "@/components/shared/FormSelect";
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

/**
 * When an installment falls due: two cells, the number of days after its milestone and the delivery batch it is tied to.
 * The three cells already say the rule to the eye; the days box is read out with the whole of it (BO-UX-26).
 */
export function PaymentPlanDueFields({
  form,
  index,
  batchCount,
}: {
  form: UseFormReturn<ContractFormValues>;
  index: number;
  batchCount: number;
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
    <>
      <td className={DOC_CELL.td}>
        <Input
          {...register(`paymentPlan.${index}.dueDays`)}
          {...fieldA11y(id("days"), e?.dueDays?.message, true)}
          aria-label={`Đợt ${n} — số ngày`}
          placeholder={milestone === "ON_SIGNING" ? String(DEFAULT_ON_SIGNING_DUE_DAYS) : "—"}
          disabled={milestone === "BEFORE_DELIVERY"}
          inputMode="numeric"
          autoComplete="off"
          className={`${FORM_INPUT_CLASS} text-right tabular-nums`}
        />
        <span id={`${id("days")}-hint`} className="sr-only">
          {dueRuleText({ milestone, dueDays, deliveryBatchSeq: batchSeq })}
        </span>
        {milestone === "AFTER_DELIVERY" && !dueDays && (
          <span aria-hidden="true" className={DOC_CELL.sub}>
            {CONTRACT_FORM_LABELS.payment.creditTerm}
          </span>
        )}
        <PlanFieldError id={id("days")} message={e?.dueDays?.message} />
      </td>
      <td className={DOC_CELL.td}>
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
      </td>
    </>
  );
}
