"use client";

/**
 * F2 (chủ dự án 03/12/2026): báo giá lập từ yêu cầu báo giá của khách thì khoá SKU từng dòng — khách đã chốt thiết kế,
 * Sale chỉ sửa số thùng và giá. BE không đổi (BE-API flow-audit-2026-12-03, "F2: No BE change"): báo giá không mang id yêu
 * cầu, nên form tìm yêu cầu đã đóng của khách trỏ tới báo giá này (`DesignProjectQuoteRequestResponse.quoteId`). BE nào
 * trả sẵn `sourceRequestId` trên báo giá thì dùng luôn, không hỏi. Khoá là UI-only — BE vẫn nhận đổi dòng.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { DESIGN_QUOTE_REQUEST_LABELS, DESIGN_QUOTE_REQUEST_PERMISSIONS } from "@/constants";
import { api } from "@/lib/api/client";
import { bePageSchema } from "@/lib/api/page-schema";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { useCan } from "@/lib/auth/components/Can";
import { quoteDesignsApproved } from "@/lib/domain/quote-design-approval";
import { omittedOrNull } from "@/lib/validation/primitives";

import type { Quote } from "./types";

/** Chỉ phần cần để nối yêu cầu với báo giá (và ngày khách muốn giao, kế hoạch 2 §C); khoá lạ bỏ qua. */
const requestPageSchema = bePageSchema(
  z.object({
    id: z.string(),
    quoteId: omittedOrNull(z.string()),
    approvedCount: z.number().int().nullish(),
    lineCount: z.number().int().nullish(),
    lines: z.array(z.object({ designStatus: z.string().nullable() })).optional(),
    desiredDeliveryDate: omittedOrNull(z.string()),
    desiredDeliveryDates: z
      .array(z.string())
      .nullish()
      .transform((dates) => dates ?? []),
  }),
);

export interface SourceRequest {
  id: string;
  approvalBlocked: boolean;
  /** Ngày khách muốn giao, tăng dần; BE cũ chỉ có một ngày → mảng một ngày; không có → []. */
  desiredDeliveryDates: string[];
}

/** Page size for finding the request, including older quotes still awaiting conversion. */
const LOOKUP_SIZE = 50;

/** Yêu cầu đã đóng của khách trỏ tới báo giá này (hoặc đúng `sourceRequestId` khi BE trả sẵn). */
export async function findSourceRequest(
  customerId: string,
  quoteId: string,
  sourceRequestId?: string | null,
  signal?: AbortSignal,
): Promise<SourceRequest | null> {
  const id = quoteId.toLowerCase();
  let found: z.infer<typeof requestPageSchema>["items"][number] | undefined;
  let page = 0;
  let hasNext = true;
  while (!found && hasNext) {
    const { data } = await api.get<unknown>("/design-project-quote-requests", {
      params: { customerId, status: "CLOSED", page, size: LOOKUP_SIZE },
      signal,
    });
    const parsed = requestPageSchema.parse(data);
    found = parsed.items.find(
      (request) =>
        (!!sourceRequestId && request.id === sourceRequestId) ||
        request.quoteId?.toLowerCase() === id,
    );
    hasNext = parsed.hasNext;
    page += 1;
  }
  if (!found) return null;
  const dates = found.desiredDeliveryDates.length
    ? found.desiredDeliveryDates
    : found.desiredDeliveryDate
      ? [found.desiredDeliveryDate]
      : [];
  return {
    id: found.id,
    desiredDeliveryDates: dates,
    // Owner 2026-12-05: old requests may still contain unapproved designs. Check lines even if counts disagree.
    approvalBlocked: !quoteDesignsApproved({ ...found, lines: found.lines ?? [] }),
  };
}

export async function findSourceRequestId(
  customerId: string,
  quoteId: string,
  signal?: AbortSignal,
): Promise<string | null> {
  return (await findSourceRequest(customerId, quoteId, null, signal))?.id ?? null;
}

/**
 * Báo giá này có lập từ yêu cầu báo giá của khách không (F2), và ngày khách muốn giao của yêu cầu đó (kế hoạch 2 §C).
 * Chưa biết / không xem được yêu cầu → `fromRequest` theo `sourceRequestId`, không có ngày.
 */
export function useSourceRequest(quote: Quote | undefined): {
  fromRequest: boolean;
  desiredDeliveryDates: string[];
  approvalBlocker: string | null;
} {
  const canRead = useCan(DESIGN_QUOTE_REQUEST_PERMISSIONS.read);
  const known = !!quote?.sourceRequestId;
  const query = useQuery({
    queryKey: ["quotes", "source-request", quote?.customerId, quote?.id] as const,
    queryFn: ({ signal }) =>
      findSourceRequest(quote?.customerId ?? "", quote?.id ?? "", quote?.sourceRequestId, signal),
    enabled: !!quote && canRead,
    retry: false,
    ...QUERY_TIMES.list,
  });
  return {
    fromRequest: known || !!query.data,
    desiredDeliveryDates: query.data?.desiredDeliveryDates ?? [],
    approvalBlocker: query.data?.approvalBlocked
      ? DESIGN_QUOTE_REQUEST_LABELS.blockedPending
      : (canRead && query.isPending) || (known && (!canRead || query.isError || !query.data))
        ? DESIGN_QUOTE_REQUEST_LABELS.blockedVerification
        : null,
  };
}

/** Báo giá này có lập từ yêu cầu báo giá của khách không (F2). Chưa biết / không xem được yêu cầu → `false`. */
export function useQuoteFromRequest(quote: Quote | undefined): boolean {
  return useSourceRequest(quote).fromRequest;
}
