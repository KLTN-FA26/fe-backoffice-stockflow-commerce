/**
 * The Vietnamese name of a print method code (`product.print_methods.name`), for screens whose BE view carries the code
 * only - the plate set (`PlateSetService.PlateSetView.methodCode`). BE `GET /print-methods` (`product-print-methods:READ`:
 * Sales, Sales Manager, Production Coordinator, Admin). Kept in `lib/` so no feature imports another; a code with no
 * name (no right, not loaded, unknown) shows as is.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { PRINT_METHOD_PERMISSIONS, SHARED_QUERY_ROOTS } from "@/constants";
import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { useCan } from "@/lib/auth/components/Can";

const printMethodNameSchema = z.object({ code: z.string(), name: z.string() });

export const printMethodNameKeys = {
  all: [SHARED_QUERY_ROOTS.printMethods, "names"] as const,
};

export async function fetchPrintMethodNames(signal?: AbortSignal): Promise<Map<string, string>> {
  const { data } = await api.get<unknown>("/print-methods", { signal });
  const rows = z.array(printMethodNameSchema.passthrough()).parse(data);
  return new Map(rows.map((row) => [row.code, row.name]));
}

/** `nameOf(code)`: the method's name, else the code itself. */
export function usePrintMethodNames() {
  const canRead = useCan(PRINT_METHOD_PERMISSIONS.read);
  const query = useQuery({
    queryKey: printMethodNameKeys.all,
    queryFn: ({ signal }) => fetchPrintMethodNames(signal),
    enabled: canRead,
    ...QUERY_TIMES.master,
  });
  const names = query.data;
  return {
    query,
    nameOf: (code: string | null | undefined): string => (code ? (names?.get(code) ?? code) : ""),
  };
}
