import { FINAL_ROUND_LABELS as F } from "@/constants/labels-final-round";

import type { ReturnGateInput } from "./lifecycle";

/** BE ReturnRequest.approve / requireSettlementApprover: four eyes, never self-approval. */
export function returnApprovalWait(
  ret: Pick<ReturnGateInput, "status" | "channel" | "requestedBy"> & {
    resolution?: { proposedBy?: string | null } | null;
  },
  userId: string | null,
): string | null {
  if (!userId) return null;
  if (ret.status === "REQUESTED" && ret.channel === "BACK_OFFICE" && ret.requestedBy === userId)
    return F.otherSales;
  if (ret.status === "SETTLEMENT_PENDING" && ret.resolution?.proposedBy === userId)
    return F.accountant;
  return null;
}
