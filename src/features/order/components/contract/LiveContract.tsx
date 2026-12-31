"use client";

import { useState } from "react";

import { readinessFieldsOf } from "../../sales-contract-readiness";
import { contractPapers } from "../../sales-contract-rules";
import { ContractActions } from "./ContractActions";
import { ContractDeliveryTable } from "./ContractDeliveryTable";
import { ContractDialogs } from "./ContractDialogs";
import { ContractHead } from "./ContractHead";
import { ContractHeadNotices } from "./ContractHeadNotices";
import { ContractHistorySection } from "./ContractHistory";
import { ContractPanel } from "./ContractPanel";
import { SignedPaymentPlan, usePaymentPlanPlace } from "./ContractPaymentPlan";
import { ContractPaymentTable } from "./ContractPaymentTable";
import { ContractSigners } from "./ContractSigners";
import { ContractTermsSummary } from "./ContractTermsSummary";
import { ContractWriting } from "./ContractWriting";
import { OrderAmendments } from "./OrderAmendments";
import { useContractDialogs } from "./useContractDialogs";
import { useContractSending } from "./useContractSending";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { ContractAmendmentState } from "../../contract-amendment";
import type { SalesContract } from "../../sales-contract-schemas";
import type { Order } from "../../types";
import type { ContractWork } from "./useContractWork";

/**
 * The contract in force, written (`ContractWriting`, a page of its own) or read: one sheet with the same parts in the same
 * order, then what follows from it: payment and invoices (`children`), amendments, history (05/12/2026).
 */
export function LiveContract({
  order,
  can,
  work,
  live,
  amendment,
  children,
}: {
  order: Order;
  can: (code: PermissionCode) => boolean;
  work: ContractWork;
  live: SalesContract;
  /** Flow audit 2026-12-03 §6.4: a supplementary quote still open, or a contract behind its order: not signed yet. */
  amendment: ContractAmendmentState;
  children?: ReactNode;
}) {
  const { actions, owner, drafting, editable, editing } = work;
  const [signed, setSigned] = useState(false);
  const dialogs = useContractDialogs();
  // The form below has changes not saved yet: the readiness above it is about the saved draft.
  const [unsaved, setUnsaved] = useState(false);
  const planPlace = usePaymentPlanPlace({ contract: live, order, can });
  const sending = useContractSending({ orderId: order.orderId, live, work, amendment });

  const buttons = (
    <ContractActions
      contract={live}
      can={can}
      // "Sửa" would do nothing where the form is already open
      actions={editing ? actions.filter((action) => action !== "edit") : actions}
      // Saving is what the open form is for: its button is the filled one of the page
      quiet={editing}
      onEdit={drafting.open}
      dialogs={dialogs}
      papers={contractPapers(live, order.status)}
      owner={owner}
      amendmentBlocked={amendment.blocked}
      sendBlockedCount={sending.blockedCount}
    />
  );
  const notices = (
    <ContractHeadNotices
      order={order}
      can={can}
      work={work}
      live={live}
      amendment={amendment}
      sending={sending}
      signed={signed}
      unsaved={unsaved}
      onSend={() => dialogs.setDialog("send")}
    />
  );

  return (
    <>
      {editing ? (
        <ContractWriting
          order={order}
          live={live}
          drafting={drafting}
          actions={buttons}
          notices={notices}
          readinessFields={readinessFieldsOf(sending.readiness.data)}
          onDirtyChange={setUnsaved}
        />
      ) : (
        <section id="contract" aria-labelledby="contract-title" className="scroll-mt-20 space-y-5">
          <ContractPanel contract={live} actions={buttons} notices={notices}>
            <ContractHead contract={live} order={order} />
            <ContractDeliveryTable contract={live} />
            {planPlace === "contract" && <ContractPaymentTable contract={live} />}
            <ContractTermsSummary contract={live} />
            <ContractSigners orderId={order.orderId} contract={live} />
          </ContractPanel>
          {planPlace === "moved" && <SignedPaymentPlan contract={live} />}
          {children}
          <OrderAmendments order={order} />
          <ContractHistorySection orderId={order.orderId} live={live} />
        </section>
      )}
      <ContractDialogs
        contract={live}
        dialogs={dialogs}
        owner={owner}
        onSigned={() => setSigned(true)}
        onSendFieldErrors={editable ? drafting.showFieldErrors : undefined}
      />
    </>
  );
}
