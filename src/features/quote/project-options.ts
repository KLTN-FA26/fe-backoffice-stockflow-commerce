"use client";

import { useCustomerDesignProjects } from "@/lib/references/customer-projects";

import { mergeCustomerProjects, projectSkuScope } from "./project-selectors";

export { customerProjectKeys, listCustomerProjects } from "@/lib/references/customer-projects";

/** Includes projects that have no request or quote yet. */
export function useCustomerProjects(customerId: string) {
  const query = useCustomerDesignProjects(customerId);
  return {
    ...query,
    data: query.data?.map((project) => ({
      ...project,
      skus: project.approvedDesigns.flatMap((design) =>
        design.customerSku ? [design.customerSku.toUpperCase()] : [],
      ),
    })),
  };
}
export function useQuoteProjects(
  customerId: string,
  projectId: string,
  quote?: { projectId?: string | null; projectName?: string | null; lines: { sku: string }[] },
) {
  const query = useCustomerProjects(customerId);
  const data = mergeCustomerProjects([
    ...(query.data ?? []).map((project) => ({
      projectId: project.id,
      projectName: project.name,
      skus: project.skus,
    })),
    ...(quote?.projectId
      ? [{ projectId: quote.projectId, projectName: quote.projectName ?? null }]
      : []),
  ]);
  const scope = projectSkuScope(data, projectId, quote);
  return {
    state: {
      data,
      scopeKnown: scope !== null,
      pending: !!customerId && query.isPending && query.fetchStatus !== "idle",
      failed: query.isError,
      retry: () => void query.refetch(),
    },
    scope,
  };
}
