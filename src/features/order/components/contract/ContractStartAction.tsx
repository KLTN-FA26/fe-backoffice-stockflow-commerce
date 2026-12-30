"use client";

import Link from "next/link";
import { FileSignature } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { useSalesOwnerAccess } from "@/lib/references/sales-owner-queries";

import { SalesOwnerAccessNote } from "@/components/backoffice/SalesOwnerNotes";
import { Notice } from "@/components/shared/Notice";
import { ActionTrigger } from "@/components/shared/ObjectActions";

import { isOwnerGatedContractAction } from "../../sales-contract-rules";

import type { Order } from "../../types";
import type { ContractWork } from "./useContractWork";

const C = ORDER_CONTRACT_LABELS.create;
const OWNER_NOTE_ID = "contract-owner-blocked";

/**
 * "Lập hợp đồng": the one thing left to do with an order that has no contract, so it is the main button of the order's
 * header (owner 30/12/2026). One click draws the draft from the quote's terms and opens it (kế hoạch 2, 04/12). BR-S12: on
 * a customer another Sale looks after it is there but off, with the reason under it (`ContractOwnerNote`).
 */
export function ContractStartAction({
  work: { contract, drafting, owner },
  onStart,
}: {
  work: ContractWork;
  onStart?: () => void;
}) {
  return (
    <ActionTrigger
      icon={FileSignature}
      label={contract ? C.again : C.start}
      disabled={!!owner.blockedReason}
      loading={drafting.creating}
      title={owner.blockedReason ?? undefined}
      describedBy={owner.blockedReason ? OWNER_NOTE_ID : undefined}
      onClick={() => {
        onStart?.();
        drafting.start();
      }}
    />
  );
}

/**
 * BR-S12, BR-S07: why the contract's buttons are off, or whom the viewer stands in for. It asks for itself (one read with
 * `work.owner`): a signed contract has no button to hold back, and still says whom one stands in for.
 */
export function ContractOwnerNote({
  order,
  work: { actions },
}: {
  order: Pick<Order, "customerId">;
  work: ContractWork;
}) {
  const owner = useSalesOwnerAccess(order.customerId);
  return (
    <SalesOwnerAccessNote
      id={OWNER_NOTE_ID}
      access={{
        blockedReason: actions.some(isOwnerGatedContractAction) ? owner.blockedReason : null,
        coverNote: owner.coverNote,
      }}
    />
  );
}

/** The contract could not be drawn up: the customer has no legal profile yet, and where to enter it (BO-UX-30). */
export function ContractLegalNotice({
  order,
  work,
}: {
  order: Pick<Order, "orderId" | "customerId">;
  work: ContractWork;
}) {
  const message = work.drafting.legalMissing;
  if (!message) return null;
  return (
    <Notice tone="warning" live className="mb-5">
      <span>
        {message}{" "}
        {order.customerId && (
          <Link
            href={ADMIN_ROUTES.customers.legalProfile(
              order.customerId,
              ADMIN_ROUTES.orders.contract(order.orderId),
            )}
            className="text-accent-text font-medium hover:underline"
          >
            {ORDER_CONTRACT_LABELS.section.legal}
          </Link>
        )}
      </span>
    </Notice>
  );
}
