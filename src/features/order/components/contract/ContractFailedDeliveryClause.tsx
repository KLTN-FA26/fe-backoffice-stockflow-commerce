"use client";

import { Controller } from "react-hook-form";

import { CONTRACT_ESIGN_LABELS as L } from "@/constants/contract-esign";
import { CONTRACT_FORM_LABELS } from "@/constants/labels-contract-form";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { InfoTip } from "@/components/shared/InfoTip";
import { Checkbox } from "@/components/ui/checkbox";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormOutput, ContractFormValues } from "../../sales-contract-form";
import type { SalesContract } from "../../sales-contract-schemas";

const ID = "contract-failedDeliveryFeeClause";

/** The clause on a delivery the buyer made fail (14 BR-37, BR-50; GT-19): printed or left out. */
export function ContractFailedDeliveryClause({
  form,
  standardTerms,
}: {
  form: UseFormReturn<ContractFormValues, unknown, ContractFormOutput>;
  standardTerms: SalesContract["standardTerms"];
}) {
  const standard = standardTerms?.failedDeliveryFeeClause;
  return (
    <Controller
      control={form.control}
      name="failedDeliveryFeeClause"
      render={({ field }) => (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Checkbox
            id={ID}
            checked={field.value ?? false}
            onCheckedChange={(checked) => field.onChange(checked === true)}
            aria-describedby={`${ID}-hint`}
          />
          <label htmlFor={ID} className="text-ink-primary">
            {L.failedDeliveryFeeClause}
          </label>
          <InfoTip
            label={CONTRACT_FORM_LABELS.explain(L.failedDeliveryFeeClause)}
            text={L.failedDeliveryFeeClauseHint}
          />
          <span id={`${ID}-hint`} className="sr-only">
            {L.failedDeliveryFeeClauseHint}
          </span>
          {standard != null && field.value !== undefined && field.value !== standard && (
            <span className="text-warning-ink text-xs">
              {L.standard(
                standard
                  ? ORDER_CONTRACT_LABELS.termsPanel.clauseYes
                  : ORDER_CONTRACT_LABELS.termsPanel.clauseNo,
              )}
            </span>
          )}
        </div>
      )}
    />
  );
}
