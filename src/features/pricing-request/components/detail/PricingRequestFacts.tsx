"use client";

import { ADMIN_ROUTES, QUOTE_PERMISSIONS } from "@/constants";
import {
  PRICING_REQUEST_DETAIL_LABELS as D,
  PRICING_REQUEST_LABELS as L,
} from "@/constants/labels-pricing-request";
import { formatDate, formatDateTime, formatPhone } from "@/lib/format";

import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CELL } from "@/components/shared/column-helpers";
import { ProfileFact, ProfileFrame, rowFillSpans } from "@/components/shared/ObjectPage";

import { CostFact, FACT_SUB, LoadFact, SourceFact } from "./PricingRequestFactCells";
import { PricingRequestStrip } from "./PricingRequestStrip";

import type { ReactNode } from "react";
import type { PricingRequest } from "../../types";

/**
 * The one-column facts of the frame, in reading order; a fact with no value is left out, not shown as "—". The customer is
 * in the page header, who holds the request and by when is on the progress strip, and a delivery in several batches has its
 * dates and loads in the table below.
 */
function factsOf(request: PricingRequest): [string, ReactNode][] {
  const [batch, ...others] = request.batches;
  const facts: [string, ReactNode][] = [];
  if (request.projectName) facts.push([D.facts.project, request.projectName]);
  facts.push([D.facts.source, <SourceFact key="source" request={request} />]);
  facts.push([
    D.facts.confirmedBy,
    <>
      {request.confirmedBy.name}
      <span className={FACT_SUB}>{formatDateTime(request.confirmedAt)}</span>
    </>,
  ]);
  if (request.feasibility) facts.push([D.facts.feasibility, request.feasibility.confirmedBy.name]);
  // Several deliveries have their days in the table below, one delivery has its day here
  const [firstDay] = request.deliveryDates;
  const day = others.length > 0 && firstDay ? null : (request.requestedDeliveryDate ?? firstDay);
  if (day) facts.push([D.facts.requestedDate, formatDate(day)]);
  if (batch && others.length === 0)
    facts.push([D.facts.load, <LoadFact key="load" batch={batch} />]);
  if (request.costed)
    facts.push([
      D.facts.validUntil,
      <CostFact key="cost" requestId={request.id} costed={request.costed} />,
    ]);
  if (request.quote)
    facts.push([
      D.facts.quote,
      <PermittedLink
        key="quote"
        permission={QUOTE_PERMISSIONS.viewPage}
        href={ADMIN_ROUTES.quotes.detail(request.quote.id)}
        className={`${CELL.code} hover:underline`}
        plainClassName={CELL.ref}
      >
        {request.quote.quoteNumber}
      </PermittedLink>,
    ]);
  return facts;
}

/**
 * Khung hồ sơ của yêu cầu (backoffice-erp-ui B11, cùng dáng khung hồ sơ đơn hàng): tiến độ ở đầu khung; dự án, nguồn, Sale
 * chốt, Điều phối xác nhận, ngày giao và khối lượng khi giao một lần, giá vốn, báo giá; địa chỉ giao trọn hàng cuối; ghi chú
 * và kết cục ở cuối khung.
 */
export function PricingRequestFacts({ request }: { request: PricingRequest }) {
  const facts = factsOf(request);
  const spans = rowFillSpans(facts.length);
  const notes = notesOf(request);
  const address = request.deliveryAddress;
  return (
    <ProfileFrame
      label={L.pageTitle}
      head={<PricingRequestStrip request={request} />}
      footer={
        notes.length > 0 ? (
          <ul className="text-ink-secondary space-y-1 text-sm">
            {notes.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : undefined
      }
    >
      {facts.map(([label, value], index) => (
        <ProfileFact key={label} label={label} span={spans[index]}>
          {value}
        </ProfileFact>
      ))}
      {/* The address is long: always its own full row, after facts that fill theirs (no lone cell, no quarter column). */}
      <ProfileFact label={D.addressTitle} span={4}>
        {address.label}
        <span className={FACT_SUB}>
          {address.recipientName} · {formatPhone(address.phone)}
        </span>
      </ProfileFact>
    </ProfileFrame>
  );
}

/** Ghi chú và kết cục, cuối khung; không có thì khung không có phần cuối. */
function notesOf(request: PricingRequest): string[] {
  return [
    request.salesNote ? `${D.salesNote}: ${request.salesNote}` : null,
    request.belowMoqNote ? `${D.belowMoqNote}: ${request.belowMoqNote}` : null,
    request.feasibility?.note ? `${D.feasibilityNote}: ${request.feasibility.note}` : null,
    // While RETURNED the reason is the page's notice; afterwards (revised, cancelled) it stays here as history.
    request.returned && request.status !== "RETURNED"
      ? D.returned(request.returned.by.name, request.returned.reason)
      : null,
    request.cancelled ? D.cancelled(request.cancelled.by.name, request.cancelled.reason) : null,
    request.supersededById ? D.superseded : null,
  ].filter((line): line is string => line !== null);
}
