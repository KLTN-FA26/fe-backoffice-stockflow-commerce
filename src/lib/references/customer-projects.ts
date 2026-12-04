"use client";

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { DESIGN_QUOTE_REQUEST_PERMISSIONS } from "@/constants";
import { CUSTOMER_PROJECTS_API, CUSTOMER_PROJECTS_QUERY_ROOT } from "@/constants/customer-projects";

import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { usePermissionChecker } from "@/lib/auth/components/Can";
import { omittedOrNull } from "@/lib/validation/primitives";

/** CustomerProjectsService.Project / ApprovedDesign. Status accepts future codes. */
export const customerProjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.string(),
  defaultProject: z.boolean(),
  approvedDesigns: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      customerSku: omittedOrNull(z.string()),
      previewUrl: omittedOrNull(z.string()),
      productName: omittedOrNull(z.string()),
      variantName: omittedOrNull(z.string()),
      unitsPerCarton: omittedOrNull(z.number().int()),
    }),
  ),
});
export type CustomerDesignProject = z.infer<typeof customerProjectSchema>;
export async function listCustomerProjects(customerId: string, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(CUSTOMER_PROJECTS_API(customerId), {
    params: { includeArchived: false },
    signal,
  });
  return z.array(customerProjectSchema).parse(data);
}
export const customerProjectKeys = {
  all: CUSTOMER_PROJECTS_QUERY_ROOT,
  byCustomer: (customerId: string) => [...CUSTOMER_PROJECTS_QUERY_ROOT, customerId] as const,
};
export function useCustomerDesignProjects(customerId: string) {
  const can = usePermissionChecker();
  return useQuery({
    queryKey: customerProjectKeys.byCustomer(customerId),
    queryFn: ({ signal }) => listCustomerProjects(customerId, signal),
    enabled: !!customerId && can(DESIGN_QUOTE_REQUEST_PERMISSIONS.read),
    ...QUERY_TIMES.list,
  });
}
