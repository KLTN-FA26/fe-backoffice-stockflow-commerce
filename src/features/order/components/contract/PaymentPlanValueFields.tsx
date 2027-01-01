"use client";

import { Controller, useWatch } from "react-hook-form";

import { CONTRACT_FORM_LABELS } from "@/constants/labels-contract-form";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { formatMoney } from "@/lib/format/money";

import { DOC_CELL } from "@/components/shared/DocumentTable";
import { FORM_INPUT_CLASS, fieldA11y } from "@/components/shared/FormField";
import { MoneyInput } from "@/components/shared/MoneyInput";
import { SegmentedControl, type SegmentedOption } from "@/components/shared/SegmentedControl";
import { Input } from "@/components/ui/input";

import { planEntryAmount } from "../../sales-contract-rules";
import { PlanFieldError } from "./PaymentPlanDueFields";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormValues } from "../../sales-contract-form";

const P = ORDER_CONTRACT_LABELS.plan;
const T = CONTRACT_FORM_LABELS.payment;
type AmountMode = ContractFormValues["paymentPlan"][number]["mode"];

const modeOption = (value: AmountMode, sign: string): SegmentedOption<AmountMode> => ({
  value,
  label: (
    <>
      <span aria-hidden="true">{sign}</span>
      <span className="sr-only">{P.amountMode[value]}</span>
    </>
  ),
});
/** "₫ | %" (R2: two fixed values are shown up front). Each button is read as its full name. */
const AMOUNT_MODE_OPTIONS = [modeOption("amount", "₫"), modeOption("percent", "%")] as const;

/**
 * How much an installment is: two cells, "Tính theo" and "Số tiền". The amount is always in the last one, so the column
 * adds up to the totals under it: typed there in ₫ mode, worked out there from the share typed beside "%" (of the total
 * with tax, as the totals are).
 */
export function PaymentPlanValueFields({
  form,
  index,
  totalWithTax,
  currency,
}: {
  form: UseFormReturn<ContractFormValues>;
  index: number;
  /** Tổng đơn có thuế — quy % ra tiền. */
  totalWithTax: number;
  currency: string;
}) {
  const { formState, control, setValue } = form;
  const e = formState.errors.paymentPlan?.[index];
  const [mode, value] = useWatch({
    control,
    name: [`paymentPlan.${index}.mode`, `paymentPlan.${index}.value`],
  });
  const id = `plan-${index}-value`;
  const n = index + 1;
  const error = e?.value?.message ?? e?.message;
  const percent = mode === "percent";
  const share =
    percent && Number(value) > 0 ? planEntryAmount({ mode, value }, totalWithTax) : null;
  const exact = share !== null && Math.abs((totalWithTax * Number(value)) / 100 - share) < 1e-6;
  return (
    <>
      <td className={DOC_CELL.td}>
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
          {percent && (
            <Controller
              control={control}
              name={`paymentPlan.${index}.value`}
              render={({ field }) => (
                <div className="relative min-w-0 flex-1">
                  <Input
                    name={field.name}
                    ref={field.ref}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    {...fieldA11y(id, error)}
                    aria-label={`Đợt ${n} — giá trị`}
                    inputMode="decimal"
                    autoComplete="off"
                    className={`${FORM_INPUT_CLASS} pr-7 text-right tabular-nums`}
                  />
                  <span
                    aria-hidden="true"
                    className="text-ink-secondary pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs"
                  >
                    %
                  </span>
                </div>
              )}
            />
          )}
        </div>
        {percent && <PlanFieldError id={id} message={error} />}
      </td>
      <td className={DOC_CELL.td}>
        {percent ? (
          // On the line of the typed amounts, ending where their digits end.
          <span
            className={`${DOC_CELL.number} flex h-9 items-center justify-end pr-2.5`}
            aria-live="polite"
          >
            {share !== null &&
              (exact ? formatMoney(share, currency) : T.rounded(formatMoney(share, currency)))}
          </span>
        ) : (
          <Controller
            control={control}
            name={`paymentPlan.${index}.value`}
            render={({ field }) => (
              <MoneyInput
                name={field.name}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                {...fieldA11y(id, error)}
                className="font-sans"
                aria-label={`Đợt ${n} — giá trị`}
              />
            )}
          />
        )}
        {!percent && <PlanFieldError id={id} message={error} />}
      </td>
    </>
  );
}
