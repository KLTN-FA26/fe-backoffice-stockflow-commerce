/**
 * "Báo giá lại" for the quote and the order screens, shared through `lib/` so `features/order` and `features/quote` do not
 * import each other. Since 18/12 (HOP-DONG-API §2.4, §6.8) it opens a pricing request prefilled from the source; what
 * stays here is the source's shape and the number of the order a draft was drawn up again from.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { SHARED_QUERY_ROOTS } from "@/constants";

import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";

/** What is drawn up again: exactly one of an accepted / converted quote or an order not cancelled. */
export type RequoteSource = { kind: "quote"; quoteId: string } | { kind: "order"; orderId: string };

const orderNumberSchema = z.object({ orderNumber: z.string() });

export const requoteSourceKeys = {
  orderNumber: (orderId: string) =>
    [SHARED_QUERY_ROOTS.salesOrders, "order-number", orderId] as const,
};

/**
 * The number of the order a draft was drawn up again from (`requotedFrom.orderId`), from `GET /orders/{id}`
 * (`sales-orders:READ`) - the quote screen does not import `features/order`. `enabled` false without that permission.
 */
export function useOrderNumber(orderId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: requoteSourceKeys.orderNumber(orderId ?? ""),
    queryFn: async ({ signal }) => {
      const { data } = await api.get<unknown>(`/orders/${encodeURIComponent(orderId ?? "")}`, {
        signal,
      });
      return orderNumberSchema.parse(data).orderNumber;
    },
    enabled: enabled && !!orderId,
    ...QUERY_TIMES.list,
  });
}
