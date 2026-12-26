import { CONTRACT_ESIGN_DIALOGS, CONTRACT_ESIGN_LABELS } from "@/constants/contract-esign";

import { formatMoney } from "@/lib/format/money";

import { ConfirmFacts, ConfirmRows } from "@/components/shared/ConfirmDetails";

import { contractDeviations } from "../../sales-contract-deviations";

import type { SalesContract } from "../../sales-contract-schemas";

/** Whose contract and how much, at the top of the dialogs that commit it. */
export function ContractDecisionFacts({ contract }: { contract: SalesContract }) {
  return (
    <ConfirmFacts
      facts={[
        [CONTRACT_ESIGN_DIALOGS.customer, contract.buyer.name],
        [
          CONTRACT_ESIGN_DIALOGS.total,
          formatMoney(contract.totals.totalAmount, contract.totals.currency),
        ],
      ]}
    />
  );
}

/** What a terms review is about, and nothing else: the terms that depart from the standard, each with the standard. */
export function ContractDeviationRows({ contract }: { contract: SalesContract }) {
  return (
    <ConfirmRows
      label={CONTRACT_ESIGN_DIALOGS.deviations}
      rows={contractDeviations(contract).map(({ term, label, value, standard }) =>
        // Special terms are prose of their own: under their name, not squeezed beside it
        term === "specialTerms"
          ? { key: term, title: label, text: value }
          : {
              key: term,
              title: label,
              value,
              against: CONTRACT_ESIGN_LABELS.standard(standard),
            },
      )}
    />
  );
}
