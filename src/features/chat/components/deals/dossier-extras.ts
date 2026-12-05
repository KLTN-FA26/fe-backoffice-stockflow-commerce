import type { ProjectDossier } from "../../project-schemas";
import type { ChatDeal } from "../../schemas";

type DossierQuote = ProjectDossier["quotes"][number]["quote"];
type DossierOrder = ProjectDossier["orders"][number];

/** What the project dossier knows of one deal and `/deals` does not: the quote's revision, its supplements, amendments. */
export interface DealExtras {
  quote: DossierQuote | null;
  supplements: DossierQuote[];
  order: DossierOrder | null;
}

const NONE: DealExtras = { quote: null, supplements: [], order: null };

/**
 * One right pane, each document once (owner decision 2026-12-05): the deal groups carry the quotes and orders, the
 * project section keeps its requests and only what no deal covers. A deal covers its standard quote (by id), the
 * supplements of that quote (`baseNumber` = its number) and its order (by id). What no deal covers stays in the project
 * section, so nothing the dossier lists is ever hidden.
 */
export function splitDossier(
  dossier: ProjectDossier | undefined,
  deals: readonly ChatDeal[],
): {
  extrasOf: (deal: ChatDeal) => DealExtras;
  leftQuotes: ProjectDossier["quotes"];
  leftOrders: ProjectDossier["orders"];
} {
  if (!dossier) return { extrasOf: () => NONE, leftQuotes: [], leftOrders: [] };
  const quoteIds = new Set(deals.flatMap((d) => (d.quote ? [d.quote.id] : [])));
  const quoteNumbers = new Set(deals.flatMap((d) => (d.quote ? [d.quote.number] : [])));
  const orderIds = new Set(deals.flatMap((d) => (d.order ? [d.order.id] : [])));
  const supplementOf = (q: DossierQuote) =>
    q.kind === "SUPPLEMENT" && !!q.baseNumber && quoteNumbers.has(q.baseNumber);
  return {
    extrasOf: (deal) => ({
      quote: dossier.quotes.find(({ quote }) => quote.id === deal.quote?.id)?.quote ?? null,
      supplements: dossier.quotes
        .map(({ quote }) => quote)
        .filter(
          (q) => !!deal.quote && q.kind === "SUPPLEMENT" && q.baseNumber === deal.quote.number,
        ),
      order: dossier.orders.find((o) => o.id === deal.order?.id) ?? null,
    }),
    leftQuotes: dossier.quotes.filter(
      ({ quote }) => !quoteIds.has(quote.id) && !supplementOf(quote),
    ),
    leftOrders: dossier.orders.filter((o) => !orderIds.has(o.id)),
  };
}
