"use client";

/**
 * Số đợt khách muốn (HOP-DONG-API 18/12 §10: `DesignProjectQuoteRequestResponse.desiredBatchCount`) cho màn Sale chốt
 * yêu cầu: gợi ý và giá trị đầu của ô số đợt. Prefill (§2.4) chỉ trả `batchCount` đã gộp (số đợt khách muốn, else số ngày,
 * else 1) nên không phân biệt được khách có ghi hay không; đọc thẳng yêu cầu của khách. BE không có GET theo id → tìm
 * trong danh sách yêu cầu của dự án đó (như `features/quote/source-request.ts`). Không tìm được / lỗi → null, màn dùng prefill.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api/client";
import { bePageSchema } from "@/lib/api/page-schema";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { omittedOrNull } from "@/lib/validation/primitives";

import { pricingRequestKeys } from "./queries";

/** Chỉ phần cần; khoá lạ bỏ qua. */
const wishPageSchema = bePageSchema(
  z.object({ id: z.string(), desiredBatchCount: omittedOrNull(z.number().int()) }),
);

/** One project holds few requests; a page this size finds it. */
const LOOKUP_SIZE = 50;

export async function getDesiredBatchCount(
  quoteRequestId: string,
  customerId: string,
  projectId: string | null,
  signal?: AbortSignal,
): Promise<number | null> {
  const { data } = await api.get<unknown>("/design-project-quote-requests", {
    params: { customerId, ...(projectId ? { projectId } : {}), page: 0, size: LOOKUP_SIZE },
    signal,
  });
  const found = wishPageSchema
    .parse(data)
    .items.find((item) => item.id.toLowerCase() === quoteRequestId.toLowerCase());
  return found?.desiredBatchCount ?? null;
}

/** Disabled (no design request behind the screen) → `isPending` stays false through `enabled`. */
export function useDesiredBatchCount(
  quoteRequestId: string | null | undefined,
  customerId: string | undefined,
  projectId: string | null | undefined,
) {
  const enabled = !!quoteRequestId && !!customerId;
  const query = useQuery({
    queryKey: [...pricingRequestKeys.all, "desired-batches", quoteRequestId, customerId] as const,
    queryFn: ({ signal }) =>
      getDesiredBatchCount(quoteRequestId ?? "", customerId ?? "", projectId ?? null, signal),
    ...QUERY_TIMES.detail,
    retry: false,
    enabled,
  });
  return { desired: query.data ?? null, waiting: enabled && query.isPending };
}
