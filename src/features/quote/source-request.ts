"use client";

/**
 * F2 (chủ dự án 03/12/2026): báo giá lập từ yêu cầu báo giá của khách thì khoá SKU từng dòng — khách đã chốt thiết kế,
 * Sale chỉ sửa số thùng và giá. BE không đổi (BE-API flow-audit-2026-12-03, "F2: No BE change"): báo giá không mang id yêu
 * cầu, nên form tìm yêu cầu đã đóng của khách trỏ tới báo giá này (`DesignProjectQuoteRequestResponse.quoteId`). BE nào
 * trả sẵn `sourceRequestId` trên báo giá thì dùng luôn, không hỏi. Khoá là UI-only — BE vẫn nhận đổi dòng.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { DESIGN_QUOTE_REQUEST_PERMISSIONS } from "@/constants";
import { api } from "@/lib/api/client";
import { bePageSchema } from "@/lib/api/page-schema";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { useCan } from "@/lib/auth/components/Can";
import { omittedOrNull } from "@/lib/validation/primitives";

import type { Quote } from "./types";

/** Chỉ phần cần để nối yêu cầu với báo giá; khoá lạ bỏ qua. */
const requestPageSchema = bePageSchema(
  z.object({ id: z.string(), quoteId: omittedOrNull(z.string()) }),
);

/** Số yêu cầu đã đóng gần nhất của khách được xem — một báo giá nháp luôn trỏ từ một yêu cầu mới đóng. */
const LOOKUP_SIZE = 50;

export async function findSourceRequestId(
  customerId: string,
  quoteId: string,
  signal?: AbortSignal,
): Promise<string | null> {
  const { data } = await api.get<unknown>("/design-project-quote-requests", {
    params: { customerId, status: "CLOSED", page: 0, size: LOOKUP_SIZE },
    signal,
  });
  const id = quoteId.toLowerCase();
  return (
    requestPageSchema.parse(data).items.find((request) => request.quoteId?.toLowerCase() === id)
      ?.id ?? null
  );
}

/** Báo giá này có lập từ yêu cầu báo giá của khách không (F2). Chưa biết / không xem được yêu cầu → `false`. */
export function useQuoteFromRequest(quote: Quote | undefined): boolean {
  const canRead = useCan(DESIGN_QUOTE_REQUEST_PERMISSIONS.read);
  const known = !!quote?.sourceRequestId;
  const query = useQuery({
    queryKey: ["quotes", "source-request", quote?.customerId, quote?.id] as const,
    queryFn: ({ signal }) => findSourceRequestId(quote?.customerId ?? "", quote?.id ?? "", signal),
    enabled: !!quote && !known && canRead,
    retry: false,
    ...QUERY_TIMES.master,
  });
  return known || !!query.data;
}
