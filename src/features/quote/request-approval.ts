"use client";

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { DESIGN_QUOTE_REQUEST_LABELS as COPY, DESIGN_QUOTE_REQUEST_PERMISSIONS } from "@/constants";

import { api } from "@/lib/api/client";
import { bePageSchema } from "@/lib/api/page-schema";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { useCan } from "@/lib/auth/components/Can";
import { quoteDesignsApproved } from "@/lib/domain/quote-design-approval";

const pageSchema = bePageSchema(
  z.object({
    id: z.string(),
    approvedCount: z.number().int().nullish(),
    lineCount: z.number().int().nullish(),
    lines: z.array(z.object({ designStatus: z.string().nullable() })).default([]),
  }),
);
const LOOKUP_SIZE = 200;

/** Owner 2026-12-05: accepting a merge must check the request, whose lines carry design statuses. */
export function useMergeRequestApproval(customerId: string, enabled: boolean) {
  const canRead = useCan(DESIGN_QUOTE_REQUEST_PERMISSIONS.read);
  const query = useQuery({
    queryKey: ["quotes", "merge-request-approval", customerId] as const,
    queryFn: async ({ signal }) => {
      const requests: z.infer<typeof pageSchema>["items"] = [];
      let page = 0;
      let hasNext = true;
      while (hasNext) {
        const { data } = await api.get<unknown>("/design-project-quote-requests", {
          params: { customerId, status: "OPEN", page, size: LOOKUP_SIZE },
          signal,
        });
        const parsed = pageSchema.parse(data);
        requests.push(...parsed.items);
        hasNext = parsed.hasNext;
        page += 1;
      }
      return requests;
    },
    enabled: enabled && canRead,
    retry: false,
    ...QUERY_TIMES.list,
  });
  return (requestId: string): string | null => {
    const request = query.data?.find((item) => item.id === requestId);
    if (!canRead || query.isError || !request) return COPY.blockedVerification;
    return quoteDesignsApproved(request) ? null : COPY.blockedPending;
  };
}
