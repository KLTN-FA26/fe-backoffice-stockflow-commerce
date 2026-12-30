"use client";

import { contractBatchPlanMismatch } from "../../sales-contract-batch-plan";
import { ContractLoadState } from "./ContractLoadState";
import { ContractNotice } from "./ContractNotice";
import { ContractSendReadinessPanel } from "./ContractSendReadinessPanel";
import { ContractOwnerNote } from "./ContractStartAction";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { ContractAmendmentState } from "../../contract-amendment";
import type { SalesContract } from "../../sales-contract-schemas";
import type { Order } from "../../types";
import type { ContractSending } from "./useContractSending";
import type { ContractWork } from "./useContractWork";

/** What there is to know before reading or writing the contract, right under its title bar. */
export function ContractHeadNotices({
  order,
  can,
  work,
  live,
  amendment,
  sending: { canSend, readiness, blockedCount, hint },
  signed,
  unsaved,
  onSend,
}: {
  order: Order;
  can: (code: PermissionCode) => boolean;
  work: ContractWork;
  live: SalesContract;
  amendment: ContractAmendmentState;
  sending: ContractSending;
  /** Its paper signature was recorded on this page just now. */
  signed: boolean;
  /** The open form has changes not saved yet: the readiness is about the saved draft. */
  unsaved: boolean;
  onSend: () => void;
}) {
  const { query, actions, owner, drafting, editable, editing } = work;
  // Read, a contract that can be sent says so by its enabled button; only what is in the way is written out.
  const readinessShown =
    canSend && (editing || readiness.isError || readiness.data?.ready === false);
  return (
    <>
      {/* Read once, not read again just now: what is on the page stays, and what is typed in the form */}
      {query.isError && (
        <ContractLoadState error={query.error} onRetry={() => void query.refetch()} />
      )}
      <ContractOwnerNote order={order} work={work} />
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
        onSend={canSend && blockedCount == null ? onSend : undefined}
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
}
