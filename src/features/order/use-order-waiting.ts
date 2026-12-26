import { CANCELLATION_REQUEST_PERMISSIONS, ORDER_PERMISSIONS, PAGE_SIZE } from "@/constants";

import { isAwaitingDecision, mayHaveDeliveryFailures } from "./delivery-failure-lifecycle";
import { useOrderDeliveryFailures } from "./delivery-failure-queries";
import { useCancellationRequests } from "./queries";
import { mayHaveShortfallCards } from "./shortfall-card-lifecycle";
import { useOrderShortfallCards } from "./shortfall-card-queries";

import type { PermissionCode } from "@/lib/auth";
import type { Order } from "./types";

/** Before the contract the customer just drops the draft; an order that ended takes no request any more (docs 17 §4.8). */
const NO_PENDING_REQUEST: readonly Order["status"][] = [
  "Draft",
  "Completed",
  "Closed",
  "Cancelled",
];

export interface OrderWaiting {
  /** Yêu cầu huỷ của khách chưa trả lời (docs 17 §5.4). */
  cancellationRequests: number;
  /** Ca giao thất bại chờ Sale quyết (docs 17 §4.15). */
  deliveryFailures: number;
  /** Thẻ giao thiếu chưa thực hiện (docs 17 §4.16, §5.8). */
  shortfalls: number;
  /** Set when one of the three could not be read: its count is then unknown, not zero. Reads it again. */
  retry: (() => void) | null;
}

/**
 * Decisions the order is waiting for, in the tabs below the lines: counted on those tabs and named in the "Việc tiếp theo"
 * strip, so nobody has to open each tab to find out. Same queries (and permissions) as the sections themselves.
 */
export function useOrderWaiting(
  order: Order,
  can: (code: PermissionCode) => boolean,
): OrderWaiting {
  const canRead = can(ORDER_PERMISSIONS.read);
  const requests = useCancellationRequests(
    { orderId: order.orderId, size: PAGE_SIZE.sm },
    {
      enabled:
        can(CANCELLATION_REQUEST_PERMISSIONS.read) && !NO_PENDING_REQUEST.includes(order.status),
    },
  );
  const failures = useOrderDeliveryFailures(order.orderId, {
    enabled: canRead && mayHaveDeliveryFailures(order),
  });
  const cards = useOrderShortfallCards(order.orderId, {
    enabled: canRead && mayHaveShortfallCards(order),
  });
  const unread = [requests, failures, cards].filter((query) => query.isError && !query.data);
  return {
    retry: unread.length > 0 ? () => unread.forEach((query) => void query.refetch()) : null,
    cancellationRequests:
      requests.data?.items.filter((request) => request.status === "PENDING").length ?? 0,
    deliveryFailures: failures.data?.filter(isAwaitingDecision).length ?? 0,
    shortfalls:
      cards.data?.filter((card) => card.status === "SENT" || card.status === "ANSWERED").length ??
      0,
  };
}
