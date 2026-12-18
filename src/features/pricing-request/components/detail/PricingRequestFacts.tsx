"use client";

import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import {
  PRICING_REQUEST_DETAIL_LABELS as D,
  PRICING_REQUEST_LABELS as L,
  PRICING_REQUEST_SOURCE_LABELS,
} from "@/constants/labels-pricing-request";
import { formatDate, formatDateTime } from "@/lib/format";

import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";

import { holderOf } from "../../selectors";

import type { PricingRequest } from "../../types";

const LINK = "text-accent-text font-medium hover:underline";

/** Dữ kiện: khách, nguồn, Sale chốt, người giữ và hạn bước, giá vốn đến, báo giá, địa chỉ, ghi chú, kết cục. */
export function PricingRequestFacts({ request }: { request: PricingRequest }) {
  const due = request.status === "AWAITING_ROUTE" ? request.routeDueAt : request.costDueAt;
  const address = request.deliveryAddress;
  return (
    <DetailPanel title={L.pageTitle}>
      <FactGrid>
        <Fact label={D.facts.customer}>{request.customerName}</Fact>
        {request.projectName && <Fact label={D.facts.project}>{request.projectName}</Fact>}
        <Fact label={D.facts.source}>{PRICING_REQUEST_SOURCE_LABELS[request.source]}</Fact>
        <Fact label={D.facts.confirmedBy}>
          {request.confirmedBy.name}
          <span className="text-ink-tertiary block font-normal">
            {formatDateTime(request.confirmedAt)}
          </span>
        </Fact>
        <Fact label={D.facts.holder}>{holderOf(request.status) ?? L.dash}</Fact>
        <Fact label={D.facts.dueAt}>
          {due ? formatDateTime(due) : L.dash}
          {request.overdue && <span className="text-danger block font-normal">{L.overdue}</span>}
        </Fact>
        <Fact label={D.facts.batches}>{request.batchCount}</Fact>
        <Fact label={D.facts.requestedDate}>
          {request.requestedDeliveryDate ? formatDate(request.requestedDeliveryDate) : L.dash}
        </Fact>
        {request.costed && (
          <Fact label={D.facts.validUntil}>
            {formatDate(request.costed.validUntil)}
            {request.costed.reusedFromNumber && (
              <span className="text-ink-tertiary block font-normal">
                {D.reusedFrom(request.costed.reusedFromNumber)}
              </span>
            )}
          </Fact>
        )}
        {request.quote && (
          <Fact label={D.facts.quote}>
            <Link className={LINK} href={ADMIN_ROUTES.quotes.detail(request.quote.id)}>
              {request.quote.quoteNumber}
            </Link>
          </Fact>
        )}
        <Fact label={D.addressTitle}>
          {address.label}
          <span className="text-ink-tertiary block font-normal">
            {address.recipientName} · {address.phone}
          </span>
        </Fact>
      </FactGrid>
      <Notes request={request} />
    </DetailPanel>
  );
}

function Notes({ request }: { request: PricingRequest }) {
  const lines = [
    request.salesNote ? `${D.salesNote}: ${request.salesNote}` : null,
    request.belowMoqNote ? `${D.belowMoqNote}: ${request.belowMoqNote}` : null,
    request.route?.productionNote ? `${D.productionNote}: ${request.route.productionNote}` : null,
    request.returned ? D.returned(request.returned.by.name, request.returned.reason) : null,
    request.cancelled ? D.cancelled(request.cancelled.by.name, request.cancelled.reason) : null,
    request.supersededById ? D.superseded : null,
    request.openRouteChange ? D.openRouteChange : null,
  ].filter((line): line is string => line !== null);
  if (lines.length === 0) return null;
  return (
    <ul className="text-ink-secondary mt-3 space-y-1 text-sm">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}
