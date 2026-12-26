import { CONTRACT_ESIGN_LABELS as L } from "@/constants/contract-esign";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { standardShortfallChoiceDays } from "./sales-contract-shortfall-terms";

import type { SalesContract } from "./sales-contract-schemas";

const T = ORDER_CONTRACT_LABELS.termsPanel;

export interface ContractDeviation {
  term:
    | "penaltyPercent"
    | "quantityTolerancePercent"
    | "warrantyMonths"
    | "shortfallChoiceDays"
    | "failedDeliveryFeeClause"
    | "specialTerms";
  label: string;
  value: string;
  /** What the standard contract says there. */
  standard: string;
}

/**
 * The terms a Sales Manager approves, each against the standard — the six ways a contract deviates (14 BR-28; BE
 * `ContractAgreement.deviates`): special terms always, a figure only when it is set and differs, the choice on a shortfall
 * other than the standard days, the failed-delivery fee clause taken out. Shown, never decided on: whether a review is
 * needed stays the BE's answer (`nonStandardTerms`).
 */
export function contractDeviations(
  contract: Pick<SalesContract, ContractDeviation["term"] | "standardTerms">,
): ContractDeviation[] {
  const standard = contract.standardTerms;
  const deviations: ContractDeviation[] = [];
  for (const term of ["penaltyPercent", "quantityTolerancePercent", "warrantyMonths"] as const) {
    const value = contract[term];
    if (value != null && standard && value !== standard[term])
      deviations.push({
        term,
        label: L[term],
        value: String(value),
        standard: String(standard[term]),
      });
  }
  const days = contract.shortfallChoiceDays;
  const standardDays = standardShortfallChoiceDays(standard);
  if (days != null && days !== standardDays)
    deviations.push({
      term: "shortfallChoiceDays",
      label: L.shortfallChoiceDays,
      value: String(days),
      standard: String(standardDays),
    });
  if (contract.failedDeliveryFeeClause === false)
    deviations.push({
      term: "failedDeliveryFeeClause",
      label: L.failedDeliveryFeeClause,
      value: T.clauseNo,
      standard: T.clauseYes,
    });
  if (contract.specialTerms)
    deviations.push({
      term: "specialTerms",
      label: L.specialTerms,
      value: contract.specialTerms,
      standard: L.noSpecialTerms,
    });
  return deviations;
}
