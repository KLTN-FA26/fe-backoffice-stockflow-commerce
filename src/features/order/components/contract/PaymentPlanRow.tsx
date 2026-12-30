"use client";

import { Controller } from "react-hook-form";
import { Trash2 } from "lucide-react";

import { CONTRACT_MILESTONE_LABELS, CONTRACT_MILESTONES } from "@/constants";
import { CONTRACT_FORM_LABELS } from "@/constants/labels-contract-form";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { SelectItem, SelectTrigger, SelectValue } from "@/components/shared/combobox-select";
import { DOC_CELL } from "@/components/shared/DocumentTable";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { FORM_INPUT_CLASS, fieldA11y } from "@/components/shared/FormField";
import { FormSelect } from "@/components/shared/FormSelect";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { DEFAULT_ON_SIGNING_DUE_DAYS } from "../../sales-contract-form";
import { PaymentPlanDueFields, PlanFieldError } from "./PaymentPlanDueFields";
import { PaymentPlanValueFields } from "./PaymentPlanValueFields";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormValues } from "../../sales-contract-form";

const P = ORDER_CONTRACT_LABELS.plan;

/**
 * One installment, one row of the plan: what it is called, when it falls due (milestone, days, delivery batch), how it is
 * worked out and what it comes to. The columns carry the names of the boxes; each box is read out with its own.
 */
export function PaymentPlanRow({
  form,
  index,
  batchCount,
  canRemove,
  onRemove,
  totalWithTax,
  currency,
}: {
  form: UseFormReturn<ContractFormValues>;
  index: number;
  batchCount: number;
  canRemove: boolean;
  onRemove: () => void;
  /** Tổng đơn có thuế — quy % ra tiền. */
  totalWithTax: number;
  currency: string;
}) {
  const { register, formState, control, getValues, setValue } = form;
  const nameError = formState.errors.paymentPlan?.[index]?.name?.message;
  const id = (field: string) => `plan-${index}-${field}`;
  const n = index + 1;
  return (
    <tr>
      <td className={`${DOC_CELL.td} text-ink-secondary leading-9 tabular-nums`}>{n}</td>
      <td className={DOC_CELL.td}>
        <Input
          {...register(`paymentPlan.${index}.name`)}
          {...fieldA11y(id("name"), nameError)}
          aria-label={`Đợt ${n} — tên`}
          className={FORM_INPUT_CLASS}
        />
        <PlanFieldError id={id("name")} message={nameError} />
      </td>
      <td className={DOC_CELL.td}>
        <Controller
          control={control}
          name={`paymentPlan.${index}.milestone`}
          render={({ field }) => (
            <FormSelect
              value={field.value}
              onValueChange={(value) => {
                field.onChange(value);
                // N10: an ON_SIGNING row left without a number of days defaults to the BE's 3 days. Moving
                // away from ON_SIGNING drops that untouched default so AFTER_DELIVERY falls back to the credit term.
                const path = `paymentPlan.${index}.dueDays` as const;
                const current = getValues(path);
                if (value === "ON_SIGNING" && !current)
                  setValue(path, String(DEFAULT_ON_SIGNING_DUE_DAYS));
                else if (value !== "ON_SIGNING" && current === String(DEFAULT_ON_SIGNING_DUE_DAYS))
                  setValue(path, "");
              }}
            >
              <SelectTrigger
                id={id("milestone")}
                aria-label={`Đợt ${n} — mốc`}
                className={FORM_SELECT_CLASS}
              >
                <SelectValue />
              </SelectTrigger>
              <TitledSelectContent title={P.milestone}>
                {CONTRACT_MILESTONES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {CONTRACT_MILESTONE_LABELS[value]}
                  </SelectItem>
                ))}
              </TitledSelectContent>
            </FormSelect>
          )}
        />
      </td>
      <PaymentPlanDueFields form={form} index={index} batchCount={batchCount} />
      <PaymentPlanValueFields
        form={form}
        index={index}
        totalWithTax={totalWithTax}
        currency={currency}
      />
      <td className="py-3 pr-2 text-right align-top">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-ink-secondary size-9"
          aria-label={CONTRACT_FORM_LABELS.payment.remove(n)}
          disabled={!canRemove}
          onClick={onRemove}
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </Button>
      </td>
    </tr>
  );
}
