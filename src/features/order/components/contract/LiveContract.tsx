"use client";

import { useState } from "react";

import { contractBatchPlanMismatch } from "../../sales-contract-batch-plan";
import { readinessFieldsOf } from "../../sales-contract-readiness";
import { contractPapers } from "../../sales-contract-rules";
import { ContractActions } from "./ContractActions";
import { ContractDeliveryTable } from "./ContractDeliveryTable";
import { ContractHead } from "./ContractHead";
import { ContractHistorySection } from "./ContractHistory";
import { ContractNotice } from "./ContractNotice";
import { ContractPanel } from "./ContractPanel";
import { SignedPaymentPlan, usePaymentPlanPlace } from "./ContractPaymentPlan";
import { ContractPaymentTable } from "./ContractPaymentTable";
import { ContractSendReadinessPanel } from "./ContractSendReadinessPanel";
import { ContractSigners } from "./ContractSigners";
import { ContractOwnerNote } from "./ContractStartAction";
import { ContractTermsSummary } from "./ContractTermsSummary";
import { ContractWriting } from "./ContractWriting";
import { OrderAmendments } from "./OrderAmendments";
import { useContractSending } from "./useContractSending";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { ContractAmendmentState } from "../../contract-amendment";
import type { SalesContract } from "../../sales-contract-schemas";
import type { Order } from "../../types";
import type { ContractDialog } from "./ContractActions";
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
  const [dialog, setDialog] = useState<ContractDialog>(null);
  // The form below has changes not saved yet: the readiness above it is about the saved draft.
  const [unsaved, setUnsaved] = useState(false);
  const planPlace = usePaymentPlanPlace({ contract: live, order, can });
  const { canSend, readiness, blockedCount, hint } = useContractSending({
    orderId: order.orderId,
    live,
    work,
    amendment,
  });

  // Read, a contract that can be sent says so by its enabled button; only what is in the way is written out.
  const readinessShown =
    canSend && (editing || readiness.isError || readiness.data?.ready === false);

  const buttons = (
    <ContractActions
      contract={live}
      can={can}
      // "Sửa" would do nothing where the form is already open
      actions={editing ? actions.filter((action) => action !== "edit") : actions}
      // Saving is what the open form is for: its button is the filled one of the page
      quiet={editing}
      onEdit={drafting.open}
      onSigned={() => setSigned(true)}
      dialog={dialog}
      setDialog={setDialog}
      papers={contractPapers(live, order.status)}
      owner={owner}
      amendmentBlocked={amendment.blocked}
      sendBlockedCount={blockedCount}
      onSendFieldErrors={editable ? drafting.showFieldErrors : undefined}
    />
  );
  const notices = (
    <>
      <ContractOwnerNote work={work} />
      <ContractNotice
        order={order}
        contract={live}
        can={can}
        signed={signed}
        sendBlocked={hint}
        batchPlan={editing ? null : contractBatchPlanMismatch(live)}
        amendment={amendment}
        canWithdrawReview={actions.includes("withdraw-review")}
        onEdit={
          actions.includes("edit") && !owner.blockedReason && !editing ? drafting.open : undefined
        }
        onSend={canSend && blockedCount == null ? () => setDialog("send") : undefined}
      />
      {readinessShown && (
        <ContractSendReadinessPanel
          readiness={readiness.data}
          pending={readiness.isPending}
          failed={readiness.isError}
          unsaved={editing && unsaved}
          prefilled={editing && drafting.draftDefaults}
          waitsForAccounting={live.status === "DRAFT" && !!live.creditWarning}
          onPick={editable ? drafting.pick : () => undefined}
        />
      )}
    </>
  );

  if (editing)
    return (
      <ContractWriting
        order={order}
        live={live}
        drafting={drafting}
        actions={buttons}
        notices={notices}
        readinessFields={readinessFieldsOf(readiness.data)}
        onDirtyChange={setUnsaved}
      />
    );
  return (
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
  );
}
