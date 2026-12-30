import { FileSignature } from "lucide-react";

import { SALES_CONTRACT_STATUS_LABELS, SALES_CONTRACT_STATUS_TONE_KEY } from "@/constants";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";
import { StatusDot } from "@/components/shared/StatusDot";

import { ContractEsignBadges } from "./ContractEsignBadges";

import type { ReactNode } from "react";
import type { SalesContract } from "../../sales-contract-schemas";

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
 * The frame of the contract in its tab: number and status on the left of the title bar, its actions on the right, then
 * `children`. Without a contract the bar carries the title alone.
 */
export function ContractPanel({
  contract = null,
  actions,
  children,
}: {
  contract?: SalesContract | null;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="border-border-default bg-bg-surface overflow-hidden rounded-(--section-radius) border shadow-(--card-shadow)">
      <header className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h2
            id="contract-title"
            className="text-ink-primary flex items-center gap-2 text-sm font-semibold"
          >
            <FileSignature className="size-3.5" aria-hidden="true" />
            {ORDER_CONTRACT_LABELS.section.title}
            {contract && (
              <span className={`${FACT_CODE_CLASS} font-normal`}>{contract.contractNumber}</span>
            )}
          </h2>
          {contract && <ContractStatus contract={contract} />}
        </div>
        {actions}
      </header>
      <div className="space-y-4 border-t border-(--table-line) p-4 empty:hidden">{children}</div>
    </div>
  );
}
