"use client";

import { DESIGN_QUOTE_REQUEST_LABELS as COPY } from "@/constants";
import { QUOTE_REQUEST_ADDRESS_LABELS } from "@/constants/labels-quote-project";
import { REQUEST_PROFILE_LABELS as L } from "@/constants/labels-request-profile";

import { formatDateTime } from "@/lib/format/date";
import { formatDesiredDelivery } from "@/lib/format/delivery-window";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { SalesOwnerLine } from "@/components/backoffice/SalesOwnerNotes";
import {
  LifecycleSteps,
  ProfileFact,
  ProfileFrame,
  fillRowSpan,
} from "@/components/shared/ObjectPage";

import { drawnQuote } from "../../selectors";
import { approvedProgress, totalCartons } from "../quote-request-columns";
import { RequestAddressFact } from "../request-address";
import { DrawnQuoteLink, PricingRequestLink } from "../RequestStatus";

import type { ReactNode } from "react";
import type { ProjectQuoteRequest } from "../../types";
const C = COPY.columns;

const STEPS = L.steps;

function currentStep(request: ProjectQuoteRequest): number {
  if (drawnQuote(request)) return STEPS.length;
  const { approved, total } = approvedProgress(request);
  return approved === total ? 2 : 1;
}

/**
 * The one-column facts in reading order. One with no value yet is left out, not shown as "—"; when the customer sent the
 * request is in the page header, how many designs it has in the approval count.
 */
function factsOf(request: ProjectQuoteRequest): [string, ReactNode][] {
  const { approved, total } = approvedProgress(request);
  const delivery = formatDesiredDelivery(request.desiredDeliveryDates, request.desiredDeliveryDate);
  const facts: [string, ReactNode][] = [
    [
      C.customer,
      <>
        <CustomerName id={request.customerId} name={request.customerName} />
        <SalesOwnerLine customerId={request.customerId} />
      </>,
    ],
    [
      C.designs,
      <span key="designs" className={approved === total ? "text-positive-ink" : undefined}>
        {COPY.approvedOf(approved, total)}
      </span>,
    ],
    [
      C.totalCartons,
      <span key="cartons" className="tabular-nums">
        {totalCartons(request)}
      </span>,
    ],
  ];
  if (delivery)
    facts.push([
      C.delivery,
      <span key="delivery" className="tabular-nums">
        {delivery}
      </span>,
    ]);
  if (request.pricingRequest)
    facts.push([L.pricingRequest, <PricingRequestLink key="pricing" row={request} />]);
  if (drawnQuote(request)) facts.push([L.quote, <DrawnQuoteLink key="quote" row={request} />]);
  if (request.closedAt)
    facts.push([
      request.closedOutcome === "QUOTED" ? L.confirmedAt : L.closedAt,
      <span key="closed" className="tabular-nums">
        {formatDateTime(request.closedAt)}
      </span>,
    ]);
  return facts;
}

/** `lifecycle`: tiến độ đầy đủ thay cho vòng đời ba bước ở đầu khung (người xem có quyền đọc tiến độ). */
export function RequestProfile({
  request,
  lifecycle,
}: {
  request: ProjectQuoteRequest;
  lifecycle?: ReactNode;
}) {
  const facts = factsOf(request);
  return (
    <ProfileFrame
      label={L.title}
      head={
        lifecycle ?? (
          <LifecycleSteps label={L.progress} steps={STEPS} current={currentStep(request)} />
        )
      }
      footer={
        request.closeReason ? (
          <>
            <p className="text-ink-tertiary mb-1 text-xs">{COPY.closeReason}</p>
            <p className="text-ink-primary max-w-[75ch] text-[0.8125rem]">{request.closeReason}</p>
          </>
        ) : undefined
      }
    >
      {facts.map(([label, value]) => (
        <ProfileFact key={label} label={label}>
          {value}
        </ProfileFact>
      ))}
      <ProfileFact label={QUOTE_REQUEST_ADDRESS_LABELS.address} span={fillRowSpan(facts.length)}>
        <RequestAddressFact request={request} />
      </ProfileFact>
    </ProfileFrame>
  );
}
