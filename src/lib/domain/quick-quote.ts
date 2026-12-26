import { z } from "zod";

import { QUICK_QUOTE_MAX_CARTONS } from "@/constants/chat-projects";

/** Navigation data only: the customer, the SKUs and their cartons the pricing request create screen starts from (§2.4). */
const quickQuoteSchema = z.object({
  customerId: z.string().min(1),
  projectId: z.string().min(1),
  lines: z
    .array(
      z.object({
        sku: z.string().min(1),
        cartons: z.number().int().positive().max(QUICK_QUOTE_MAX_CARTONS),
      }),
    )
    .min(1),
});

/** A design the quick quote can list; `previewUrl` (signed link) shows what is being quoted. */
interface QuickQuoteDesign {
  id: string;
  name: string;
  customerSku: string | null;
  previewUrl?: string | null;
}

export function quickQuoteDesigns<D extends QuickQuoteDesign>(
  projects: readonly { id: string; approvedDesigns: readonly D[] }[],
  projectId: string,
): D[] {
  return (
    projects
      .find((project) => project.id === projectId)
      ?.approvedDesigns.filter((d) => !!d.customerSku) ?? []
  );
}
export function quickQuoteDraft(
  customerId: string,
  projectId: string,
  designs: readonly { id: string; customerSku: string | null }[],
  quantities: Readonly<Record<string, string>>,
) {
  return quickQuoteSchema.safeParse({
    customerId,
    projectId,
    lines: designs.flatMap((design) => {
      const value = quantities[design.id]?.trim();
      return value && Number(value) !== 0
        ? [{ sku: design.customerSku, cartons: Number(value) }]
        : [];
    }),
  });
}
