/**
 * Tìm báo giá cho "công ty chịu làm lại khuôn hết hạn" (BE: báo giá SENT / ACCEPTED, gửi trước ngày hết hạn khuôn) —
 * `GET /quotes?search&status=SENT&status=ACCEPTED` (`sales-quotes:READ`). Không import `features/quote`.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { COMBOBOX_MAX_ROWS } from "@/constants";
import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";

import { plateSetKeys } from "./queries";

const quoteRefSchema = z.object({
  id: z.string(),
  quoteNumber: z.string(),
  customerName: z.string().nullish(),
});
const quoteRefPageSchema = z.object({
  items: z.array(quoteRefSchema),
  totalElements: z.number().int().min(0).optional(),
});

export type QuoteRef = z.infer<typeof quoteRefSchema>;

export function useBorneQuoteSearch(q: string, enabled = true) {
  return useQuery({
    queryKey: [...plateSetKeys.all, "quote-search", q] as const,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ page: "0", size: String(COMBOBOX_MAX_ROWS) });
      params.set("search", q.trim());
      params.append("status", "SENT");
      params.append("status", "ACCEPTED");
      const { data } = await api.get<unknown>("/quotes", { params, signal });
      const page = quoteRefPageSchema.parse(data);
      return { items: page.items, total: page.totalElements ?? page.items.length };
    },
    enabled: enabled && q.trim() !== "",
    ...QUERY_TIMES.list,
  });
}
