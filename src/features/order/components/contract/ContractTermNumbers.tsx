"use client";

import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";
import { FORM_INPUT_CLASS, FormField, fieldA11y } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormOutput, ContractFormValues } from "../../sales-contract-form";

const T = ORDER_CONTRACT_LABELS.terms;

/** Hai điều khoản số cuối hợp đồng (S06-8): số lần in mẫu miễn phí, thời hạn khiếu nại — bắt buộc, đơn vị là hậu tố. */
export function ContractTermNumbers({
  form,
}: {
  form: UseFormReturn<ContractFormValues, unknown, ContractFormOutput>;
}) {
  const errors = form.formState.errors;
  const fields = [
    { id: "contract-samples", name: "freeSampleRounds", copy: T.rounds, pad: "pr-10" },
    { id: "contract-return", name: "returnWindowDays", copy: T.returnWindow, pad: "pr-12" },
  ] as const;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {fields.map(({ id, name, copy, pad }) => (
        <FormField key={id} id={id} label={copy.label} required error={errors[name]?.message}>
          <div className="relative">
            <Input
              {...form.register(name)}
              {...fieldA11y(id, errors[name]?.message)}
              inputMode="numeric"
              autoComplete="off"
              className={`${FORM_INPUT_CLASS} ${pad}`}
            />
            <span
              aria-hidden="true"
              className="text-ink-secondary pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs"
            >
              {copy.unit}
            </span>
          </div>
        </FormField>
      ))}
    </div>
  );
}
