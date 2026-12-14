"use client";

import { Controller } from "react-hook-form";

import {
  CONTRACT_ESIGN_LABELS as L,
  CONTRACT_ESIGN_LIMITS as LIMITS,
} from "@/constants/contract-esign";

import {
  FIELD_HINT_CLASS,
  FormField,
  FORM_INPUT_CLASS,
  fieldA11y,
} from "@/components/shared/FormField";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

import { standardShortfallChoiceDays } from "../../sales-contract-shortfall-terms";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormOutput, ContractFormValues } from "../../sales-contract-form";
import type { SalesContract } from "../../sales-contract-schemas";

const DAYS_ID = "contract-shortfallChoiceDays";
const CLAUSE_ID = "contract-failedDeliveryFeeClause";

/**
 * Hai điều khoản P7 của form soạn (hợp đồng API P7 §D; 14 BR-37, BR-50; GT-19): "Hạn chọn hướng giao thiếu (ngày)" (1–30,
 * trống = chuẩn, mặc định 7) và ô "Điều khoản giao thất bại". Khác chuẩn → huy hiệu "Khác chuẩn" của phần Điều khoản.
 */
export function ContractShortfallTermsFields({
  form,
  standardTerms,
}: {
  form: UseFormReturn<ContractFormValues, unknown, ContractFormOutput>;
  standardTerms?: SalesContract["standardTerms"];
}) {
  const error = form.formState.errors.shortfallChoiceDays?.message;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField
        id={DAYS_ID}
        label={L.shortfallChoiceDays}
        error={error}
        hint={L.shortfallChoiceDaysHint}
      >
        <Input
          {...form.register("shortfallChoiceDays")}
          {...fieldA11y(DAYS_ID, error, true)}
          inputMode="numeric"
          maxLength={String(LIMITS.shortfallChoiceDays).length}
          placeholder={String(standardShortfallChoiceDays(standardTerms))}
          className={FORM_INPUT_CLASS}
        />
      </FormField>
      <Controller
        control={form.control}
        name="failedDeliveryFeeClause"
        render={({ field }) => (
          <div className="flex min-w-0 flex-col gap-1">
            <label
              htmlFor={CLAUSE_ID}
              className="text-ink-secondary flex items-center gap-2 text-[0.8125rem] font-medium"
            >
              <Checkbox
                id={CLAUSE_ID}
                checked={field.value ?? false}
                onCheckedChange={(checked) => field.onChange(checked === true)}
                aria-describedby={`${CLAUSE_ID}-hint`}
              />
              {L.failedDeliveryFeeClause}
            </label>
            <p id={`${CLAUSE_ID}-hint`} className={FIELD_HINT_CLASS}>
              {L.failedDeliveryFeeClauseHint}
            </p>
          </div>
        )}
      />
    </div>
  );
}
