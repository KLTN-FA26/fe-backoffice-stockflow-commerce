import { RETURN_STATUS_BY_API } from "@/constants/returns";
import { statusLabelVi } from "@/lib/status-map";

import type { ReturnApiStatus, ReturnReadStatus } from "@/constants/returns";

const MAIN: readonly ReturnApiStatus[] = [
  "REQUESTED",
  "AWAITING_RETURN",
  "RECEIVED",
  "SETTLEMENT_PENDING",
  "RESOLVED",
];

const labelOf = (status: ReturnApiStatus): string =>
  statusLabelVi(RETURN_STATUS_BY_API[status], "rma") ?? status;

export interface ReturnLifecycle {
  steps: readonly string[];
  /** Chỉ số bước hiện tại; bằng `steps.length` = đã qua hết. */
  current: number;
  endTone?: "danger" | "muted";
}

/**
 * Vòng đời của yêu cầu trả hàng (BE `ReturnStatus`): chờ duyệt → chờ hàng về → hàng đã về → chờ duyệt hoàn tiền → xong. Từ
 * chối, rút, quá hạn là nhánh rẽ, đứng làm bước cuối. Trạng thái cũ hoặc lạ: không vẽ thanh, không đoán.
 */
export function returnLifecycle(status: ReturnReadStatus): ReturnLifecycle | null {
  switch (status) {
    case "REQUESTED":
    case "AWAITING_RETURN":
    case "RECEIVED":
    case "SETTLEMENT_PENDING":
      return { steps: MAIN.map(labelOf), current: MAIN.indexOf(status) };
    case "RESOLVED":
      return { steps: MAIN.map(labelOf), current: MAIN.length };
    case "REJECTED":
      return { steps: [labelOf("REQUESTED"), labelOf(status)], current: 2, endTone: "danger" };
    case "CANCELLED":
      return { steps: [labelOf("REQUESTED"), labelOf(status)], current: 2, endTone: "muted" };
    case "EXPIRED":
      return {
        steps: [labelOf("REQUESTED"), labelOf("AWAITING_RETURN"), labelOf(status)],
        current: 3,
        endTone: "muted",
      };
    default:
      return null;
  }
}
