"use client";

import { Controller, useWatch } from "react-hook-form";
import { cn } from "cn";
import { Trash2 } from "lucide-react";

import { CONTRACT_MILESTONE_LABELS, CONTRACT_MILESTONES } from "@/constants";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { formatMoney } from "@/lib/format/money";
import { FIELD_LABEL_CLASS, FORM_INPUT_CLASS, fieldA11y } from "@/components/shared/FormField";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { FormSelect } from "@/components/shared/FormSelect";
import { SelectItem, SelectTrigger, SelectValue } from "@/components/shared/combobox-select";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { SegmentedControl, type SegmentedOption } from "@/components/shared/SegmentedControl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { DEFAULT_ON_SIGNING_DUE_DAYS } from "../../sales-contract-form";
import { planEntryAmount } from "../../sales-contract-rules";

import { PaymentPlanDueFields, PlanFieldError as FieldError } from "./PaymentPlanDueFields";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormValues } from "../../sales-contract-form";

const P = ORDER_CONTRACT_LABELS.plan;
type AmountMode = ContractFormValues["paymentPlan"][number]["mode"];
/** "₫ | %" beside the value box (R2: two fixed values are shown up front). Each button is read as its full name. */
const AMOUNT_MODE_OPTIONS: readonly SegmentedOption<AmountMode>[] = [
  {
    value: "amount",
    label: (
      <>
        <span aria-hidden="true">₫</span>
        <span className="sr-only">{P.amountMode.amount}</span>
      </>
    ),
  },
  {
    value: "percent",
    label: (
      <>
        <span aria-hidden="true">%</span>
        <span className="sr-only">{P.amountMode.percent}</span>
      </>
    ),
  },
];
const NUM = `${FORM_INPUT_CLASS} text-right tabular-nums`;

/**
 * Một đợt thanh toán: lưới cùng baseline cho tên, mốc, giá trị, hạn, đợt giao và xoá; gợi ý nằm ngay dưới ô tương ứng.
 * Các đợt thẳng cột với nhau nên ở màn rộng chỉ đợt đầu mang tên ô; các đợt sau vẫn đọc được bằng trình đọc màn hình.
 * Lỗi gắn vào ô qua `fieldA11y`.
 * bo-20: đợt tính theo % hiện số tiền tương ứng ngay dưới ô (theo tổng có thuế, như tổng các đợt).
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
  const e = formState.errors.paymentPlan?.[index];
  const [mode, value] = useWatch({
    control,
    name: [`paymentPlan.${index}.mode`, `paymentPlan.${index}.value`],
  });
  const percentAmount =
    mode === "percent" && Number(value) > 0
      ? formatMoney(planEntryAmount({ mode, value }, totalWithTax), currency)
      : null;
  const id = (field: string) => `plan-${index}-${field}`;
  const n = index + 1;
  const valueError = e?.value?.message ?? e?.message;
  const label = cn(FIELD_LABEL_CLASS, "mb-1 block whitespace-nowrap", index > 0 && "xl:sr-only");
  return (
    <li className="grid grid-cols-2 items-start gap-3 border-t border-(--table-line) pt-3 first:border-t-0 first:pt-0 xl:grid-cols-[minmax(14rem,2fr)_minmax(8rem,0.8fr)_minmax(12rem,1.2fr)_minmax(14rem,1.2fr)_auto] xl:border-t-0 xl:pt-0">
      <div className="min-w-0">
        <label htmlFor={id("name")} className={label}>
          {P.name}
        </label>
        <Input
          {...register(`paymentPlan.${index}.name`)}
          {...fieldA11y(id("name"), e?.name?.message)}
          aria-label={`Đợt ${n} — tên`}
          placeholder={P.name}
          className={FORM_INPUT_CLASS}
        />
        <FieldError id={id("name")} message={e?.name?.message} />
      </div>
      <div className="min-w-0">
        <label htmlFor={id("milestone")} className={label}>
          {P.milestone}
        </label>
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
      </div>
      <div className="min-w-0">
        <label htmlFor={id("value")} className={label}>
          {P.value}
        </label>
        <div className="flex items-start gap-2">
          <SegmentedControl
            label={`Đợt ${n} — tính theo`}
            options={AMOUNT_MODE_OPTIONS}
            className="h-9 shrink-0 flex-nowrap [&_button]:min-h-0"
            value={mode}
            onChange={(next) => {
              if (next === mode) return;
              setValue(`paymentPlan.${index}.mode`, next, { shouldDirty: true });
              // "30,5" as a percent is not "30 ₫": the number means something else now, so it is cleared and
              // asked again (an error shows at once when the form was already submitted).
              setValue(`paymentPlan.${index}.value`, "", {
                shouldDirty: true,
                shouldValidate: formState.isSubmitted,
              });
            }}
          />
          <div className="min-w-0 flex-1">
            <Controller
              control={control}
              name={`paymentPlan.${index}.value`}
              render={({ field }) =>
                mode === "percent" ? (
                  <div className="relative">
                    <Input
                      name={field.name}
                      ref={field.ref}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      {...fieldA11y(id("value"), valueError)}
                      aria-label={`Đợt ${n} — giá trị`}
                      inputMode="decimal"
                      className={`${NUM} pr-7`}
                    />
                    <span
                      aria-hidden="true"
                      className="text-ink-secondary pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs"
                    >
                      %
                    </span>
                  </div>
                ) : (
                  <MoneyInput
                    name={field.name}
                    ref={field.ref}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    {...fieldA11y(id("value"), valueError)}
                    aria-label={`Đợt ${n} — giá trị`}
                  />
                )
              }
            />
          </div>
        </div>
        {percentAmount && (
          <p className="text-ink-secondary mt-1 text-right text-xs tabular-nums">
            {P.percentAmount(percentAmount)}
          </p>
        )}
        <FieldError id={id("value")} message={valueError} />
      </div>
      <PaymentPlanDueFields form={form} index={index} batchCount={batchCount} labelClass={label} />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={cn("mt-6 h-9 w-9 shrink-0", index > 0 && "xl:mt-0")}
        aria-label={`Xoá đợt thanh toán ${n}`}
        disabled={!canRemove}
        onClick={onRemove}
      >
        <Trash2 className="size-4" />
      </Button>
    </li>
  );
}
