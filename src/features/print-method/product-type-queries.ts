import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { listTypeMembers, listUnmatchedTemplates } from "./product-type-api";
import { printProductTypeKeys } from "./queries";

/** Khoá con của `print-product-types`: mẫu chưa có loại, quy cách thuộc loại — mọi mutation loại làm mới cả gốc. */
export const productTypeChildKeys = {
  unmatched: [...printProductTypeKeys.all, "unmatched"] as const,
  members: (id: string) => [...printProductTypeKeys.all, "members", id] as const,
};

export function useUnmatchedTemplates(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: productTypeChildKeys.unmatched,
    queryFn: ({ signal }) => listUnmatchedTemplates(signal),
    ...QUERY_TIMES.list,
    enabled: options?.enabled !== false,
  });
}

export function useTypeMembers(id: string | null) {
  return useQuery({
    queryKey: productTypeChildKeys.members(id ?? ""),
    queryFn: ({ signal }) => listTypeMembers(id ?? "", signal),
    ...QUERY_TIMES.list,
    enabled: Boolean(id),
  });
}
