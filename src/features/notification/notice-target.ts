/**
 * Where a notice leads. The BE links an order as a whole (`/admin/orders/{id}`) and says what the notice is about beside
 * the link, in `sourceType`, `category` or `dedupeKey`: read from there, the bell opens the part of the order that is to
 * be dealt with instead of the top of its page. Nothing recognised: the BE's own link.
 */

import { ADMIN_ROUTES, ORDER_SECTIONS } from "@/constants";

import type { Notification } from "./types";

const BY_SOURCE: Readonly<Record<string, string>> = {
  INSTALLMENT: ORDER_SECTIONS.payment,
  SALES_CONTRACT: ORDER_SECTIONS.contract,
  DELIVERY_FAILURE_CASE: ORDER_SECTIONS.deliveryFailures,
  DELIVERY_SHORTFALL: ORDER_SECTIONS.shortfalls,
};

/** The source is the shipment that cannot leave; what it waits for is the customer's money. */
const BY_CATEGORY: Readonly<Record<string, string>> = {
  PAYMENT_DUE_AT_PACKING: ORDER_SECTIONS.payment,
};

/** BE `SalesFollowUpService`: the source is the order itself, the key names the work. */
const BY_KEY: readonly (readonly [RegExp, string])[] = [
  [/^(?:order-unpaid|payment-hold|payment-restored):/, ORDER_SECTIONS.payment],
  [/^contract-credit-review:/, ORDER_SECTIONS.contract],
  [/^delivery-failure-(?:open|overdue):/, ORDER_SECTIONS.deliveryFailures],
  [/^shortfall-overdue:/, ORDER_SECTIONS.shortfalls],
];

const ORDER_ID = "[0-9a-f-]{36}";
const ORDER_PAGE = new RegExp(`^${ADMIN_ROUTES.orders.detail(ORDER_ID)}$`, "i");

export function noticeTarget(
  item: Pick<Notification, "link" | "sourceType" | "category" | "dedupeKey">,
): string | null {
  if (!item.link || !ORDER_PAGE.test(item.link)) return item.link;
  const section =
    BY_SOURCE[item.sourceType ?? ""] ??
    BY_CATEGORY[item.category] ??
    BY_KEY.find(([pattern]) => pattern.test(item.dedupeKey ?? ""))?.[1];
  return section ? `${item.link}#${section}` : item.link;
}
