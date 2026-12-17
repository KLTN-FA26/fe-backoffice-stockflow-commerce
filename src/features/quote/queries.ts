import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";

import {
  findQuoteConversationId,
  getCustomerCreditPosition,
  getQuote,
  getQuoteStatusCounts,
  listCustomerSkus,
  listQuotes,
} from "./api";

import type { ListQuoteParams, QuoteStatusCountParams } from "./api";
import type { Quote, QuoteRow } from "./types";

export const quoteKeys = createQueryKeys<ListQuoteParams>("quotes");

export const useQuotes = createListQuery<QuoteRow, ListQuoteParams>(quoteKeys, listQuotes);
export const useQuote = createDetailQuery<Quote>(quoteKeys, getQuote);

/**
 * Số trên tab trạng thái của danh sách (audit bo-06). Khoá nằm dưới `["quotes", "list"]`: mọi chỗ làm mới danh sách
 * (invalidate `quoteKeys.all` sau thao tác) làm mới luôn số đếm; cùng độ tươi với danh sách.
 */
export function useQuoteStatusCounts(params: QuoteStatusCountParams, enabled = true) {
  return useQuery({
    queryKey: [...quoteKeys.all, "list", "status-counts", params] as const,
    queryFn: ({ signal }) => getQuoteStatusCounts(params, signal),
    enabled,
    placeholderData: keepPreviousData,
    ...QUERY_TIMES.list,
  });
}

export const customerSkuKeys = {
  all: ["customer-skus"] as const,
  byCustomer: (customerId: string) => [...customerSkuKeys.all, customerId] as const,
};

/** SKU riêng của khách cho form báo giá. */
export function useCustomerSkus(customerId: string | undefined) {
  return useQuery({
    queryKey: customerSkuKeys.byCustomer(customerId ?? ""),
    queryFn: ({ signal }) => listCustomerSkus(customerId ?? "", signal),
    enabled: !!customerId,
    ...QUERY_TIMES.master,
  });
}

/** BO-UX-19: the conversation to open from the quote's status card (only for staff who may read chats). */
export function useQuoteConversationId(
  quote: { id: string; customerId: string },
  enabled: boolean,
) {
  return useQuery({
    queryKey: [...quoteKeys.all, "conversation", quote.id] as const,
    queryFn: ({ signal }) => findQuoteConversationId(quote, signal),
    enabled,
    ...QUERY_TIMES.master,
  });
}

/** Hạn mức / dư nợ của khách cho khung tóm tắt form báo giá; `enabled` gồm quyền `customer-credit-profiles:READ`. */
export function useCustomerCreditPosition(customerId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: [...quoteKeys.all, "credit-position", customerId ?? ""] as const,
    queryFn: ({ signal }) => getCustomerCreditPosition(customerId ?? "", signal),
    enabled: enabled && !!customerId,
    ...QUERY_TIMES.detail,
  });
}
