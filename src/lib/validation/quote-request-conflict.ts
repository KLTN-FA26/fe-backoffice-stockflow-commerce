import { z } from "zod";

import { QUOTE_REQUEST_CONFLICT_LABELS as L } from "@/constants/labels-quote-request-conflict";

/** DesignProjectQuoteRequestService.Conflict: the same shape for a request and merge ask. */
export const quoteRequestConflictSchema = z.object({
  index: z.number().int().nonnegative(),
  designId: z.string(),
  designName: z.string().nullish(),
  where: z.string(),
  requestId: z.string().nullish(),
  quoteId: z.string().nullish(),
  baseQuoteId: z.string().nullish(),
  quoteNumber: z.string().nullish(),
  cartonsNow: z.number().int(),
  cartonsAsked: z.number().int(),
  choices: z.array(z.string()),
  reason: z.string().nullish(),
});
export const quoteRequestConflictsSchema = z.object({
  conflicts: z.array(quoteRequestConflictSchema),
});
export function quoteRequestConflictMessage(details: unknown): string {
  const parsed = quoteRequestConflictsSchema.safeParse(details);
  if (!parsed.success) return L.fallback;
  return (
    parsed.data.conflicts
      .map((c) =>
        L.line(
          c.designName ?? L.design,
          c.quoteNumber ??
            (c.where in L.where ? L.where[c.where as keyof typeof L.where] : L.document),
          c.cartonsNow,
          c.cartonsAsked,
          c.choices
            .flatMap((choice) =>
              choice in L.choices ? [L.choices[choice as keyof typeof L.choices]] : [],
            )
            .join(" / "),
        ),
      )
      .join("; ") || L.fallback
  );
}
