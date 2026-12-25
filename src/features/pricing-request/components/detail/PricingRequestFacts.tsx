"use client";

import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import {
  PRICING_REQUEST_DETAIL_LABELS as D,
  PRICING_REQUEST_LABELS as L,
  PRICING_REQUEST_SOURCE_LABELS,
} from "@/constants/labels-pricing-request";
import { formatDate, formatDateTime, formatPhone } from "@/lib/format";

import { CELL } from "@/components/shared/column-helpers";
import { ProfileFact, ProfileFrame, rowFillSpans } from "@/components/shared/ObjectPage";

import { holderOf } from "../../selectors";
import { PricingRequestStrip } from "./PricingRequestStrip";

import type { ReactNode } from "react";
import type { PricingRequest } from "../../types";

// A document number that is a link: mono in the link colour (CELL.code), as the lists show it.
const LINK = `${CELL.code} hover:underline`;
const SUB = "text-ink-tertiary block text-xs font-normal";

/** The one-column facts of the frame, in reading order; a fact with no value is left out, not shown as "—". */
function factsOf(request: PricingRequest): [string, ReactNode][] {
  // "Hạn xử lý" only while someone still works on the request; a finished one has no deadline left.
  const due =
    request.status === "AWAITING_ROUTE"
      ? request.routeDueAt
      : request.status === "AWAITING_COST"
        ? request.costDueAt
        : null;
  const holder = holderOf(request.status);
  const facts: [string, ReactNode][] = [[D.facts.customer, request.customerName]];
  if (request.projectName) facts.push([D.facts.project, request.projectName]);
  facts.push([D.facts.source, PRICING_REQUEST_SOURCE_LABELS[request.source]]);
  facts.push([
    D.facts.confirmedBy,
    <>
      {request.confirmedBy.name}
      <span className={SUB}>{formatDateTime(request.confirmedAt)}</span>
    </>,
  ]);
  if (request.feasibility)
    facts.push([
      D.facts.feasibility,
      <>
        {request.feasibility.confirmedBy.name}
        <span className={SUB}>{formatDateTime(request.feasibility.confirmedAt)}</span>
      </>,
    ]);
  if (holder) facts.push([D.facts.holder, holder]);
  if (due)
    facts.push([
      D.facts.dueAt,
      <span key="due" className={request.overdue ? "text-danger" : "tabular-nums"}>
        {formatDateTime(due)}
        {request.overdue && <span className="block text-xs">{L.overdue}</span>}
      </span>,
    ]);
  facts.push([
    D.facts.batches,
    <span key="batches" className="tabular-nums">
      {request.batchCount}
    </span>,
  ]);
  if (request.requestedDeliveryDate)
    facts.push([D.facts.requestedDate, formatDate(request.requestedDeliveryDate)]);
  if (request.costed)
    facts.push([
      D.facts.validUntil,
      <>
        {formatDate(request.costed.validUntil)}
        {request.costed.reusedFromNumber && (
          <span className={SUB}>{D.reusedFrom(request.costed.reusedFromNumber)}</span>
        )}
      </>,
    ]);
  if (request.quote)
    facts.push([
      D.facts.quote,
      <Link key="quote" className={LINK} href={ADMIN_ROUTES.quotes.detail(request.quote.id)}>
        {request.quote.quoteNumber}
      </Link>,
    ]);
  return facts;
}

/**
 * Khung hồ sơ của yêu cầu (backoffice-erp-ui B11, cùng dáng khung hồ sơ đơn hàng): tiến độ ở đầu khung; khách, nguồn, Sale
 * chốt, Điều phối xác nhận, người giữ và hạn bước, số đợt, ngày mong muốn, giá vốn đến, báo giá; địa chỉ giao lấp đầy hàng
 * cuối (không lộ ô trống); ghi chú và kết cục ở cuối khung.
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
        <span className={SUB}>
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
