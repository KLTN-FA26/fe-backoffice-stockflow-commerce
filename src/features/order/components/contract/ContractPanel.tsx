import { SALES_CONTRACT_STATUS_LABELS, SALES_CONTRACT_STATUS_TONE_KEY } from "@/constants";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { DocumentSheet } from "@/components/shared/DocumentSheet";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";
import { StatusDot } from "@/components/shared/StatusDot";

import { ContractEsignBadges } from "./ContractEsignBadges";

import type { ReactNode } from "react";
import type { SalesContract } from "../../sales-contract-schemas";

const S = ORDER_CONTRACT_LABELS.section;

/** Where the contract stands: its status, then what else is open about it (terms review, late to sign). */
export function ContractStatus({ contract }: { contract: SalesContract }) {
  return (
    <>
      <StatusDot
        domain="order"
        status={SALES_CONTRACT_STATUS_TONE_KEY[contract.status]}
        label={SALES_CONTRACT_STATUS_LABELS[contract.status]}
      />
      <ContractEsignBadges contract={contract} />
    </>
  );
}

/**
 * The contract in its tab, one sheet like the quote and the order: number and status at the left of the title bar, its
 * actions at the right, what there is to know right under it (`notices`), then the paper itself (`children`). Without a
 * contract the bar carries the title alone.
 */
export function ContractPanel({
  contract = null,
  actions,
  notices,
  children,
}: {
  contract?: SalesContract | null;
  actions?: ReactNode;
  notices?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <DocumentSheet label={contract ? `${S.title} ${contract.contractNumber}` : S.title}>
      <header className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h2
            id="contract-title"
            className="text-ink-primary flex flex-wrap items-baseline gap-x-2 text-base font-semibold"
          >
            {S.title}
            {contract && <span className={FACT_CODE_CLASS}>{contract.contractNumber}</span>}
          </h2>
          {contract && <ContractStatus contract={contract} />}
        </div>
        {actions}
      </header>
      <div className="space-y-3 px-4 py-4 empty:hidden">{notices}</div>
      {children}
    </DocumentSheet>
  );
}
