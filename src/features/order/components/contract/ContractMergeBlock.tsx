"use client";

import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import { ApiError } from "@/lib/api/error";
import { mergeConflictDetails } from "@/lib/domain/merge-conflict";

import { useOrder } from "../../queries";

/** The 409 carries a number, not an id; use the order's source quote for navigation. */
export function ContractMergeBlock({
  orderId,
  quoteNumber,
}: {
  orderId: string;
  quoteNumber?: string | null;
}) {
  const order = useOrder(orderId);
  const quoteId = order.data?.sourceQuoteId;
  return (
    <p className="text-ink-secondary text-xs whitespace-normal">
      {F.mergePending(quoteNumber ?? order.data?.sourceQuoteNumber)}{" "}
      {quoteId && (
        <Link
          href={`${ADMIN_ROUTES.quotes.detail(quoteId)}#merge-asks`}
          className="text-accent-text hover:underline"
        >
          {F.mergeAsks}
        </Link>
      )}
    </p>
  );
}

/** 409 `CONTRACT_MERGE_ASK_PENDING` (send, credit approval, paper signature — BE `OrderMergeAsks`). */
export function isContractMergeError(error: unknown): error is ApiError {
  return error instanceof ApiError && error.code === "CONTRACT_MERGE_ASK_PENDING";
}

/** The quote the asks wait on, as the 409 names it (`details.quoteNumber`); null when it does not. */
export function contractMergeNumber(error: unknown): string | null {
  return isContractMergeError(error) ? (mergeConflictDetails(error)?.quoteNumber ?? null) : null;
}
