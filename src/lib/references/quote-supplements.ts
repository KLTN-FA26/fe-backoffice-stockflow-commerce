import { useState } from "react";
import { z } from "zod";

import { QUOTE_API_PATHS } from "@/constants/quote-amendments";

import { api } from "@/lib/api/client";
import { createMutation } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";

const supplementRefSchema = z.object({
  id: z.string(),
  quoteNumber: z.string(),
  status: z.string(),
});
export type SupplementRef = z.infer<typeof supplementRefSchema>;

/** `POST /quotes/{baseQuoteId}/supplements`: mở (hoặc trả lại báo giá bổ sung đang mở) — idempotent theo `requestId`. */
export async function openSupplement(input: {
  baseQuoteId: string;
  requestId: string;
}): Promise<SupplementRef> {
  const { data } = await api.post<unknown>(QUOTE_API_PATHS.supplements(input.baseQuoteId), {
    requestId: input.requestId,
  });
  return supplementRefSchema.parse(data);
}

const useOpenSupplementMutation = createMutation(openSupplement, {
  invalidate: [QUERY_ROOTS.quotes, QUERY_ROOTS.orders],
  showErrorToast: false,
});

/** Mở báo giá bổ sung: một `requestId` cho mỗi màn (bấm lại → BE trả cùng báo giá). */
export function useOpenSupplementAction() {
  const [requestId] = useState(() => crypto.randomUUID());
  const mutation = useOpenSupplementMutation();
  return {
    ...mutation,
    open: (
      baseQuoteId: string,
      onOpened: (supplement: SupplementRef) => void,
      onError?: (error: unknown) => void,
    ) => mutation.mutate({ baseQuoteId, requestId }, { onSuccess: onOpened, onError }),
  };
}
