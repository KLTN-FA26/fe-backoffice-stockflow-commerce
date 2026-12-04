import { z } from "zod";

import { QUICK_QUOTE_MAX_CARTONS } from "@/constants/chat-projects";

/** Navigation data only; the existing quote form validates and prices the draft. */
export const quickQuoteSchema = z.object({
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
export type QuickQuote = z.infer<typeof quickQuoteSchema>;
export function parseQuickQuote(raw: string | null): QuickQuote | undefined {
  if (!raw) return undefined;
  try {
    const result = quickQuoteSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
}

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
