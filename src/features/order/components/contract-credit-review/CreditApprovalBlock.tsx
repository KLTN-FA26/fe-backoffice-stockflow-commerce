"use client";

import Link from "next/link";

import { ADMIN_ROUTES, SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import { useCan } from "@/lib/auth";

import { useSalesContract } from "../../sales-contract-queries";
import { ContractMergeBlock } from "../contract/ContractMergeBlock";

import type { ContractCreditReview } from "../../contract-credit-review-schemas";

/** The queue omits mergeAskPending; the contract is the server authority for that flag. */
export function useCreditApprovalBlock(row: ContractCreditReview, enabled: boolean) {
  const canRead = useCan(SALES_CONTRACT_PERMISSIONS.read);
  const contract = useSalesContract(row.orderId, enabled && canRead);
  const merge = contract.data?.mergeAskPending ?? false;
  const reason = merge
    ? F.mergePending()
    : row.openSupplement
      ? F.creditSupplement(row.openSupplement.quoteNumber)
      : null;
  return {
    reason,
    pending: enabled && canRead && contract.isPending,
    notice: merge ? (
      <ContractMergeBlock orderId={row.orderId} />
    ) : row.openSupplement ? (
      <p className="text-ink-secondary text-xs whitespace-normal">
        {reason}{" "}
        <Link
          className="text-accent-text hover:underline"
          href={ADMIN_ROUTES.quotes.detail(row.openSupplement.quoteId)}
        >
          {F.openQuote(row.openSupplement.quoteNumber)}
        </Link>
      </p>
    ) : null,
  };
}
