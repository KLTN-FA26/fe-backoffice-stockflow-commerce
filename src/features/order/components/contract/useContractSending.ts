"use client";

import { CONTRACT_ESIGN_ERRORS } from "@/constants/contract-esign";

import { toLocalIsoDate } from "@/lib/format/date";

import { contractTermsNeedApproval } from "../../sales-contract-esign-rules";
import { readinessBlocks, useContractSendReadiness } from "../../sales-contract-readiness";
import { sendBlockers, sendBlockersText } from "../../sales-contract-rules";

import type { ContractAmendmentState } from "../../contract-amendment";
import type { SalesContract } from "../../sales-contract-schemas";
import type { ContractWork } from "./useContractWork";

/**
 * Whether the contract can go to the customer, and what the BE says is still missing (`GET …/send-readiness`). Only the
 * BE's answer turns the button off ("còn N mục"). While it cannot answer, `hint` is the FE's own reminder and the button
 * stays on (kế hoạch 2, ràng buộc an toàn).
 */
export function useContractSending({
  orderId,
  live,
  work: { actions, owner },
  amendment,
}: {
  orderId: string;
  live: SalesContract;
  work: Pick<ContractWork, "actions" | "owner">;
  amendment: Pick<ContractAmendmentState, "blocked">;
}) {
  const canSend = actions.includes("send") && !owner.blockedReason;
  const readiness = useContractSendReadiness(orderId, live, canSend);
  const today = toLocalIsoDate(new Date().toISOString());
  const hint =
    canSend && readiness.isError
      ? (amendment.blocked ?? contractTermsNeedApproval(live))
        ? CONTRACT_ESIGN_ERRORS.CONTRACT_TERMS_REVIEW_REQUIRED
        : sendBlockersText(sendBlockers(live, today))
      : null;
  return {
    canSend,
    readiness,
    /** How many points are still missing; null = nothing holds the button (ready, loading, or no answer). */
    blockedCount: canSend ? readinessBlocks(readiness.data) : null,
    hint,
  };
}

export type ContractSending = ReturnType<typeof useContractSending>;
