import { cn } from "cn";

import { CONTRACT_ESIGN_LABELS as L } from "@/constants/contract-esign";
import { CONTRACT_TERM_FACTS, contractTermText } from "@/constants/labels-contract-form";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "@/components/shared/fact-classes";

import { contractDeviations } from "../../sales-contract-deviations";
import { DEFAULT_RETURN_WINDOW_DAYS } from "../../sales-contract-form";
import { termsReviewOutcome } from "../../sales-contract-terms-review";

import { ContractPart } from "./ContractPart";

import type { ReactNode } from "react";
import type { SalesContract } from "../../sales-contract-schemas";

const T = ORDER_CONTRACT_LABELS.termsPanel;
const FIGURES = [
  "penaltyPercent",
  "quantityTolerancePercent",
  "warrantyMonths",
  "shortfallChoiceDays",
] as const;

/** One term beside its name; what the standard contract says is right under a value that departs from it. */
function Term({
  label,
  standard,
  wide = false,
  children,
}: {
  label: string;
  standard?: string;
  /** Words, not a figure: the whole width of the sheet. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid min-w-0 grid-cols-[minmax(0,11rem)_minmax(0,1fr)] gap-x-4",
        wide && "@min-[44rem]/sheet:col-span-2 @min-[66rem]/sheet:col-span-3",
      )}
    >
      <dt className={cn(FACT_LABEL_CLASS, "leading-5")}>{label}</dt>
      <dd className={cn(FACT_VALUE_CLASS, "min-w-0 leading-5")}>
        <span className={cn(wide && "block max-w-[75ch] font-normal whitespace-pre-wrap")}>
          {children}
        </span>
        {standard && (
          <span className="text-warning-ink block text-xs font-normal">{L.standard(standard)}</span>
        )}
      </dd>
    </div>
  );
}

/**
 * The terms of the contract, name and value side by side in as many columns as the head has. A value that departs from the
 * standard says what the standard is: those are what a Sales Manager approves (14 BR-28). A term the contract does not have
 * (an old BE, a contract signed before 10/12/2026: GT-27) is left out.
 */
export function ContractTermsSummary({ contract }: { contract: SalesContract }) {
  // BE cũ (chưa có điều khoản ký số) không trả các trường này: khi đó chỉ còn in mẫu và hạn khiếu nại.
  const esignTerms = contract.termsReview != null || contract.specialTerms != null;
  const review = termsReviewOutcome(contract);
  const deviations = contractDeviations(contract);
  const standardOf = (term: (typeof deviations)[number]["term"]) =>
    deviations.find((deviation) => deviation.term === term)?.standard;
  const figures = FIGURES.flatMap((term) => {
    const value =
      term === "shortfallChoiceDays"
        ? contract.shortfallChoiceDays
        : esignTerms
          ? (contract[term] ?? contract.standardTerms?.[term])
          : null;
    const standard = standardOf(term);
    return value == null
      ? []
      : [{ term, value, standard: standard && contractTermText(term, standard) }];
  });
  return (
    <ContractPart
      title={L.terms}
      // A rejected review leads the contract's own strip instead (`ContractNotice`)
      note={
        review?.approved && [review.text, review.note?.label, review.note?.text].join(" ").trim()
      }
    >
      {/* px-4 and gap-x-8: the columns start where those of the head above start */}
      <dl className="grid grid-cols-1 gap-x-8 gap-y-3 px-4 py-4 @min-[44rem]/sheet:grid-cols-2 @min-[66rem]/sheet:grid-cols-3">
        <Term label={CONTRACT_TERM_FACTS.freeSampleRounds.label}>
          {contractTermText("freeSampleRounds", contract.freeSampleRounds)}
        </Term>
        <Term label={CONTRACT_TERM_FACTS.returnWindowDays.label}>
          {contract.returnWindowDays != null
            ? contractTermText("returnWindowDays", contract.returnWindowDays)
            : ORDER_CONTRACT_LABELS.section.defaultDays(DEFAULT_RETURN_WINDOW_DAYS)}
        </Term>
        {figures.map(({ term, value, standard }) => (
          <Term key={term} label={CONTRACT_TERM_FACTS[term].label} standard={standard}>
            {contractTermText(term, value)}
          </Term>
        ))}
        {contract.failedDeliveryFeeClause != null && (
          <Term label={L.failedDeliveryFeeClause} standard={standardOf("failedDeliveryFeeClause")}>
            {contract.failedDeliveryFeeClause ? T.clauseYes : T.clauseNo}
          </Term>
        )}
        {contract.specialTerms && (
          <Term label={L.specialTerms} standard={standardOf("specialTerms")} wide>
            {contract.specialTerms}
          </Term>
        )}
      </dl>
    </ContractPart>
  );
}
