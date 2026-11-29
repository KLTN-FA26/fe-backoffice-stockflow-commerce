/**
 * Address change after signing — the customer's messages usable as consent (AC2, HOP-DONG-API-2 §C3). Under
 * `orderKeys.all`: a change (which invalidates the order) or reopening the dialog loads them again.
 */

import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { getAddressConsentMessages } from "./address-change-api";
import { orderKeys } from "./queries";

export const addressConsentKeys = {
  messages: (orderId: string) => [...orderKeys.all, "address-consent-messages", orderId] as const,
};

/** Only fetched while "Tin nhắn của khách" is the chosen evidence (`enabled`). */
export function useAddressConsentMessages(orderId: string, enabled: boolean) {
  return useQuery({
    queryKey: addressConsentKeys.messages(orderId),
    queryFn: ({ signal }) => getAddressConsentMessages(orderId, signal),
    ...QUERY_TIMES.detail,
    // Opening the dialog shows the latest: the customer may just have agreed in the chat.
    staleTime: 0,
    enabled: !!orderId && enabled,
  });
}
