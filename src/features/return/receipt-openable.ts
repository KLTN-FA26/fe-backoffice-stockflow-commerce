import { RETURN_RECEIPT_FALLBACK_STATUSES } from "@/constants/returns";

import type { ReturnGateInput } from "./lifecycle";

/** WF-05 Q-11, BE-13: follow the server flag; older servers allow receipts while awaiting goods. */
export function receiptOpenable(ret: ReturnGateInput): boolean {
  if (ret.receiptOpenable != null) return ret.receiptOpenable;
  return (RETURN_RECEIPT_FALLBACK_STATUSES as readonly string[]).includes(ret.status);
}

/** BE-23: an existing draft must finish counting before another receipt opens. */
export function receiptCreatableNow(ret: ReturnGateInput): boolean {
  return receiptOpenable(ret) && ret.receiptDraftOpen !== true;
}
