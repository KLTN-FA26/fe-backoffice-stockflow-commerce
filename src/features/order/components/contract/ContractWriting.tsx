"use client";

import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { ObjectHeader } from "@/components/shared/ObjectPage";

import { scrollToSection } from "../scroll-to-section";
import { ContractEditor } from "./ContractEditor";
import { ContractStatus } from "./ContractPanel";

import type { ReactNode } from "react";
import type { SalesContract } from "../../sales-contract-schemas";
import type { Order } from "../../types";
import type { ContractFieldError } from "./useContractEditor";
import type { ContractWork } from "./useContractWork";

const S = ORDER_CONTRACT_LABELS.section;

/**
 * Writing a contract is a page of its own (owner 30/12/2026): its number, what is still missing, the form, and nothing of
 * the order around it.
 */
export function ContractWriting({
  order,
  live,
  drafting,
  actions,
  notices,
  readinessFields,
  onDirtyChange,
}: {
  order: Order;
  live: SalesContract;
  drafting: ContractWork["drafting"];
  actions: ReactNode;
  notices: ReactNode;
  readinessFields: readonly ContractFieldError[] | null;
  onDirtyChange: (dirty: boolean) => void;
}) {
  return (
    <section id="contract" aria-label={S.title} className="scroll-mt-20 pb-24">
      <ObjectHeader
        name={`${S.title} ${live.contractNumber}`}
        status={<ContractStatus contract={live} />}
        meta={
          <>
            <span>{S.ofOrder(order.orderNumber)}</span>
            <span>{live.buyer.name}</span>
          </>
        }
        actions={actions}
      />
      <div className="mb-5 space-y-3 empty:hidden">{notices}</div>
      <ContractEditor
        contract={live}
        order={order}
        focus={drafting.focus}
        fieldErrors={drafting.fieldErrors}
        readinessFields={readinessFields}
        onDirtyChange={onDirtyChange}
        onDone={drafting.close}
        onSaved={() => {
          drafting.close();
          // S06-4: back at the top of the contract, with what is still missing, the send button and the status in view.
          scrollToSection("contract");
        }}
      />
    </section>
  );
}
