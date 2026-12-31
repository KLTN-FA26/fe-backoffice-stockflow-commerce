import { ADMIN_ROUTES, QUOTE_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";
import { CONTRACT_AMENDMENT_LABELS as A } from "@/constants/labels-quote-amendment";

import type { PermissionCode } from "@/lib/auth";
import type { SalesContract } from "./sales-contract-schemas";
import type { Order } from "./types";

/**
 * Flow audit 2026-12-03 §6.1: an order made from a quote is changed by a supplementary quote until its contract is signed.
 * UI-only: Backend phải re-check (409 QUOTE_SUPPLEMENT_NOT_ALLOWED); a refusal known beforehand turns the action off with
 * its reason (`supplementRefusal`) instead of hiding it.
 */
export function takesSupplement(
  order: Pick<Order, "status" | "sourceQuoteId" | "sourceQuoteNumber">,
  can: (code: PermissionCode) => boolean,
): boolean {
  return (
    !!order.sourceQuoteId &&
    !!order.sourceQuoteNumber &&
    (order.status === "Draft" || order.status === "Pending Contract") &&
    can(SALES_CONTRACT_PERMISSIONS.read) &&
    can(QUOTE_PERMISSIONS.create)
  );
}

/** Backend facts used to refuse sending/signing; no lookup or recalculation. */
export function useContractAmendment(
  order: Pick<Order, "amendments" | "openSupplement"> &
    Partial<Pick<Order, "sourceQuoteId" | "sourceQuoteNumber">>,
  contract:
    | Partial<
        Pick<
          SalesContract,
          | "openSupplement"
          | "contentStaleSince"
          | "contentMismatches"
          | "mergeAskPending"
          | "supplementInPreparation"
        >
      >
    | null
    | undefined,
) {
  // The order's view first: it carries the status (DRAFT opens the editor). The contract's has none (BE
  // `SalesContracts.OpenSupplement`), so a supplement known only from it is linked to its detail page.
  const fromContract = contract?.openSupplement;
  const supplement: {
    quoteId: string;
    quoteNumber: string;
    status: string | null;
    visibleToCustomer?: boolean;
  } | null = order.openSupplement ?? (fromContract ? { ...fromContract, status: null } : null);
  const mismatches = contract?.contentMismatches ?? [];
  const stale = !!contract?.contentStaleSince || mismatches.length > 0;
  const mergeHref =
    contract?.mergeAskPending && order.sourceQuoteId
      ? `${ADMIN_ROUTES.quotes.detail(order.sourceQuoteId)}#merge-asks`
      : null;
  const blocked = contract?.mergeAskPending
    ? F.mergePending(order.sourceQuoteNumber)
    : supplement
      ? A.supplementOpen(supplement.quoteNumber)
      : stale
        ? A.stale(
            mismatches
              .map((reason) =>
                reason in A.mismatches
                  ? A.mismatches[reason as keyof typeof A.mismatches]
                  : A.unknownMismatch,
              )
              .join("; "),
          )
        : null;
  return { mergeHref, supplement, mismatches, amendments: order.amendments ?? [], blocked };
}
export type ContractAmendmentState = Omit<ReturnType<typeof useContractAmendment>, "mergeHref"> & {
  mergeHref?: string | null;
};
