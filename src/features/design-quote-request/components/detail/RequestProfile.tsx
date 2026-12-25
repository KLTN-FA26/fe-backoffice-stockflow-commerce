"use client";

import { DESIGN_QUOTE_REQUEST_LABELS as COPY } from "@/constants";
import { QUOTE_REQUEST_ADDRESS_LABELS } from "@/constants/labels-quote-project";
import { REQUEST_PROFILE_LABELS as L } from "@/constants/labels-request-profile";

import { formatDateTime } from "@/lib/format/date";
import { formatDesiredDelivery } from "@/lib/format/delivery-window";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { SalesOwnerLine } from "@/components/backoffice/SalesOwnerNotes";
import { LifecycleSteps, ProfileFact, ProfileFrame } from "@/components/shared/ObjectPage";

import { approvedProgress, totalCartons } from "../quote-request-columns";
import { RequestAddressFact } from "../request-address";

import type { ReactNode } from "react";
import type { ProjectQuoteRequest } from "../../types";
const C = COPY.columns;

const STEPS = L.steps;

function currentStep(request: ProjectQuoteRequest): number {
  if (request.status === "CLOSED" && request.closedOutcome === "QUOTED") return STEPS.length;
  const { approved, total } = approvedProgress(request);
  return approved === total ? 2 : 1;
}

/** `lifecycle`: tiến độ đầy đủ thay cho vòng đời ba bước ở đầu khung (người xem có quyền đọc tiến độ). */
export function RequestProfile({
  request,
  lifecycle,
}: {
  request: ProjectQuoteRequest;
  lifecycle?: ReactNode;
}) {
  const { approved, total } = approvedProgress(request);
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
      <ProfileFact label={C.customer}>
        <CustomerName id={request.customerId} name={request.customerName} />
        <SalesOwnerLine customerId={request.customerId} />
      </ProfileFact>
      <ProfileFact label={C.designs}>
        <span className={approved === total ? "text-positive-ink" : undefined}>
          {COPY.approvedOf(approved, total)}
        </span>
      </ProfileFact>
      <ProfileFact label={C.totalCartons}>
        <span className="tabular-nums">{totalCartons(request)}</span>
      </ProfileFact>
      <ProfileFact label={C.delivery}>
        <span className="tabular-nums">
          {formatDesiredDelivery(request.desiredDeliveryDates, request.desiredDeliveryDate) ?? "—"}
        </span>
      </ProfileFact>
      <ProfileFact label={QUOTE_REQUEST_ADDRESS_LABELS.address} span={2}>
        <RequestAddressFact request={request} />
      </ProfileFact>
      <ProfileFact label={C.requestedAt}>
        <span className="tabular-nums">{formatDateTime(request.requestedAt)}</span>
      </ProfileFact>
      <ProfileFact label={L.lines}>
        <span className="tabular-nums">{request.lines.length}</span>
      </ProfileFact>
      <ProfileFact label={L.closedAt}>
        <span className="tabular-nums">
          {request.closedAt ? formatDateTime(request.closedAt) : "—"}
        </span>
      </ProfileFact>
      <ProfileFact label={L.quote}>
        {request.quoteNumber ?? (request.status === "OPEN" ? L.notQuoted : "—")}
      </ProfileFact>
    </ProfileFrame>
  );
}
