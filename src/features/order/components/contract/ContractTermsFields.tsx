"use client";

import { useWatch } from "react-hook-form";

import {
  CONTRACT_ESIGN_LABELS as L,
  CONTRACT_ESIGN_LIMITS as LIMITS,
} from "@/constants/contract-esign";
import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";

import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { StatusDot } from "@/components/shared/StatusDot";
import { Textarea } from "@/components/ui/textarea";

import {
  shortfallTermsNonstandard,
  standardShortfallChoiceDays,
} from "../../sales-contract-shortfall-terms";
import { ContractFailedDeliveryClause } from "./ContractFailedDeliveryClause";
import { ContractTermRow } from "./ContractTermRow";
import { DraftSection } from "./DraftSection";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormOutput, ContractFormValues } from "../../sales-contract-form";
import type { SalesContract } from "../../sales-contract-schemas";
import type { DraftSectionState } from "./DraftSection";

const TITLE = CONTRACT_DRAFTING_LABELS.sections.terms;
const NUMERIC_FIELDS = ["penaltyPercent", "quantityTolerancePercent", "warrantyMonths"] as const;
const SPECIAL_ID = "contract-special-terms";

/** What the standard says where the typed figure departs from it; an empty box is the standard's own. */
function departedFrom(typed: string | undefined, standard: number | null | undefined) {
  if (!typed || standard == null || Number(typed) === standard) return null;
  return String(standard);
}

/**
 * The terms: the figures on the left under one another, the agreement in words on the right. A figure that departs from
 * the standard contract says what the standard is right beside it, and the part is marked "Khác chuẩn": those are what a
 * Sales Manager has to approve (14 BR-28). An old BE without e-sign terms (`editable` false) has the two required ones only.
 */
export function ContractTermsFields({
  state,
  form,
  standardTerms,
  editable = true,
}: {
  state?: DraftSectionState;
  form: UseFormReturn<ContractFormValues, unknown, ContractFormOutput>;
  standardTerms: SalesContract["standardTerms"];
  editable?: boolean;
}) {
  const { control, register, formState } = form;
  const terms = useWatch({ control, name: "specialTerms" }) ?? "";
  const numeric = useWatch({ control, name: NUMERIC_FIELDS });
  const [choiceDays, feeClause] = useWatch({
    control,
    name: ["shortfallChoiceDays", "failedDeliveryFeeClause"],
  });
  const departures = NUMERIC_FIELDS.map((field, index) =>
    departedFrom(numeric[index], standardTerms?.[field]),
  );
  // BR-28 (14): dung sai, hạn chọn hướng giao thiếu, điều khoản giao thất bại khác chuẩn → cần duyệt (hợp đồng API P7 §D)
  const nonstandard =
    !!terms.trim() ||
    shortfallTermsNonstandard(
      { shortfallChoiceDays: choiceDays, failedDeliveryFeeClause: feeClause },
      standardTerms,
    ) ||
    departures.some((standard) => standard !== null);
  const standardDays = standardShortfallChoiceDays(standardTerms);
  const specialError = formState.errors.specialTerms?.message;
  return (
    <DraftSection
      section="terms"
      title={TITLE}
      {...state}
      mark={editable && nonstandard && <StatusDot domain="order" status="Nonstandard" />}
    >
      <fieldset className="grid min-w-0 grid-cols-1 gap-x-12 gap-y-5 px-4 py-4 @min-[60rem]/sheet:grid-cols-2">
        <legend className="sr-only">{TITLE}</legend>
        <dl className="grid grid-cols-[minmax(0,13.5rem)_minmax(0,1fr)] content-start gap-x-4 gap-y-2.5">
          <ContractTermRow form={form} term="freeSampleRounds" id="contract-samples" required />
          <ContractTermRow form={form} term="returnWindowDays" id="contract-return" required />
          {editable && (
            <>
              {NUMERIC_FIELDS.map((field, index) => (
                <ContractTermRow
                  key={field}
                  form={form}
                  term={field}
                  id={`contract-${field}`}
                  name={L[field]}
                  // P7 (GT-18): giữ tên ô, giải thích nghĩa mới — ngưỡng thiếu nhỏ khi giao
                  hint={field === "quantityTolerancePercent" ? L.quantityToleranceHint : undefined}
                  standard={departures[index]}
                  placeholder={
                    standardTerms?.[field] != null ? String(standardTerms[field]) : undefined
                  }
                />
              ))}
              <ContractTermRow
                form={form}
                term="shortfallChoiceDays"
                id="contract-shortfallChoiceDays"
                name={L.shortfallChoiceDays}
                hint={L.shortfallChoiceDaysHint}
                standard={departedFrom(choiceDays, standardDays)}
                placeholder={String(standardDays)}
                maxLength={String(LIMITS.shortfallChoiceDays).length}
              />
            </>
          )}
        </dl>
        {editable && (
          <div className="min-w-0 space-y-4">
            <FormField id={SPECIAL_ID} label={L.specialTerms} error={specialError}>
              <Textarea
                {...register("specialTerms")}
                {...fieldA11y(SPECIAL_ID, specialError)}
                rows={6}
                maxLength={LIMITS.specialTerms}
                className={FORM_TEXTAREA_CLASS}
              />
              <p className="flex justify-between gap-4 text-xs">
                <span className="text-warning-ink">
                  {terms.trim() && L.standard(L.noSpecialTerms)}
                </span>
                <span className="text-ink-tertiary tabular-nums" aria-live="polite">
                  {terms.length} / {LIMITS.specialTerms}
                </span>
              </p>
            </FormField>
            <ContractFailedDeliveryClause form={form} standardTerms={standardTerms} />
          </div>
        )}
      </fieldset>
    </DraftSection>
  );
}
