"use client";

import { SALES_CONTRACT_PERMISSIONS } from "@/constants";

import { useSalesOwnerAccess } from "@/lib/references/sales-owner-queries";

import { useSalesContract } from "../../sales-contract-queries";
import { allowedContractActions, isOwnerGatedContractAction } from "../../sales-contract-rules";
import { isPastContract } from "../../selectors";

import { useContractDrafting } from "./useContractDrafting";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { Order } from "../../types";

/**
 * The contract of an order and the work on it, held once for the whole page: the header draws it up, the page gives way to
 * the form while it is being written, the tab reads it. Same query as before, no extra call.
 */
export function useContractWork(
  order: Pick<Order, "orderId" | "customerId" | "status">,
  can: (code: PermissionCode) => boolean,
) {
  const canRead = can(SALES_CONTRACT_PERMISSIONS.read);
  const query = useSalesContract(order.orderId, canRead);
  const contract = query.data ?? null;
  const live = contract && contract.status !== "CANCELLED" ? contract : null;
  const actions = query.isSuccess ? allowedContractActions(contract, order.status, can) : [];
  // BR-S12 — UI-only, Backend phải re-check (409 CUSTOMER_OWNED_BY_OTHER_SALES). Who looks after the customer is read with
  // the page only where it can hold a button back: past its contract an order has none of those.
  const ownerMatters =
    canRead && (!isPastContract(order.status) || actions.some(isOwnerGatedContractAction));
  const owner = useSalesOwnerAccess(ownerMatters ? order.customerId : null);
  const drafting = useContractDrafting({
    orderId: order.orderId,
    ownerName: owner.ownerName,
    onOwnerError: owner.refresh,
  });
  // 15 BR-11, contract terms review: a draft waiting for a decision is not edited meanwhile.
  const editable =
    !!contract &&
    contract.status === "DRAFT" &&
    contract.creditReview !== "PENDING" &&
    contract.termsReview !== "PENDING";
  // Sent, or waiting for somebody's answer: the form is done with. Left marked open, it would take the whole page over by
  // itself the day the draft comes back to be changed.
  if (drafting.editing && live && !editable) drafting.close();
  return {
    canRead,
    query,
    contract,
    /** The contract in force; null when there is none or it was cancelled. */
    live,
    owner,
    drafting,
    actions,
    editable,
    /** The draft is open in its form: the page shows that work and nothing else. */
    editing: !!live && drafting.editing && editable,
  };
}

export type ContractWork = ReturnType<typeof useContractWork>;
