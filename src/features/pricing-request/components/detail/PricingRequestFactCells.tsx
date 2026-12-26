"use client";

import Link from "next/link";

import {
  ADMIN_ROUTES,
  DESIGN_QUOTE_REQUEST_PERMISSIONS,
  ORDER_PERMISSIONS,
  PRICING_ROUTE_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";
import {
  PRICING_REQUEST_DETAIL_LABELS as D,
  PRICING_REQUEST_SOURCE_LABELS,
} from "@/constants/labels-pricing-request";
import { formatDate, formatDecimal, formatNumber } from "@/lib/format";

import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CodeText } from "@/components/shared/CodeText";
import { CELL } from "@/components/shared/column-helpers";

import { sourceDocument } from "../../detail-view";

import type { PricingRequest } from "../../types";

export const FACT_SUB = "text-ink-tertiary block text-xs font-normal";
// A document number that is a link: mono in the link colour (CELL.code), as the lists show it.
const CODE_LINK = `${CELL.code} hover:underline`;
const TEXT_LINK = "text-accent-text hover:underline";
const SUB_LINK = `${TEXT_LINK} block w-fit text-xs font-normal`;

/** Where the request came from, opening the customer's request, the quote or the order it was confirmed from. */
export function SourceFact({ request }: { request: PricingRequest }) {
  const label = PRICING_REQUEST_SOURCE_LABELS[request.source];
  const from = sourceDocument(request);
  if (from?.kind === "quoteRequest")
    return (
      <PermittedLink
        permission={DESIGN_QUOTE_REQUEST_PERMISSIONS.viewPage}
        href={ADMIN_ROUTES.designProjectQuoteRequests.detail(from.id, request.customerId)}
        className={TEXT_LINK}
      >
        {label}
      </PermittedLink>
    );
  const page =
    from?.kind === "quote"
      ? { permission: QUOTE_PERMISSIONS.viewPage, href: ADMIN_ROUTES.quotes.detail(from.id) }
      : from && {
          permission: ORDER_PERMISSIONS.viewPage,
          href: ADMIN_ROUTES.orders.detail(from.id),
        };
  return (
    <>
      {label}
      {from && page && (
        <span className="block text-xs font-normal">
          <PermittedLink {...page} className={CODE_LINK} plainClassName={CELL.ref}>
            {from.number}
          </PermittedLink>
        </span>
      )}
    </>
  );
}

/** Until when the cost holds, the way to it for whoever prices, and the request it was taken over from. */
export function CostFact({
  requestId,
  costed,
}: {
  requestId: string;
  costed: NonNullable<PricingRequest["costed"]>;
}) {
  const { reusedFromId, reusedFromNumber } = costed;
  return (
    <>
      {formatDate(costed.validUntil)}
      <PermittedLink
        permission={PRICING_ROUTE_PERMISSIONS.read}
        href={ADMIN_ROUTES.pricingRequests.costs(requestId)}
        className={SUB_LINK}
        fallback={null}
      >
        {D.openCosts}
      </PermittedLink>
      {reusedFromId && reusedFromNumber && (
        <Link className={SUB_LINK} href={ADMIN_ROUTES.pricingRequests.detail(reusedFromId)}>
          <CodeText>{D.reusedFrom(reusedFromNumber)}</CodeText>
        </Link>
      )}
    </>
  );
}

/** Cartons with their volume and weight, for a request delivered at once; several batches have a table of their own. */
export function LoadFact({ batch }: { batch: PricingRequest["batches"][number] }) {
  const measures = [
    batch.volumeM3 == null ? null : D.volume(formatDecimal(batch.volumeM3, 3)),
    batch.weightKg == null ? null : D.weight(formatDecimal(batch.weightKg, 2)),
  ].filter((text): text is string => text !== null);
  return (
    <>
      {D.cartons(formatNumber(batch.cartons))}
      {measures.length > 0 && <span className={FACT_SUB}>{measures.join(" · ")}</span>}
    </>
  );
}
