import {
  PRICING_REQUEST_LABELS,
  PRICING_REQUEST_STATUS_LABELS,
  ROUTE_CHANGE_STATUS_LABELS,
} from "@/constants/labels-pricing-request";
import { PRICING_REQUEST_STATUS_TONES, ROUTE_CHANGE_STATUS_TONES } from "@/constants/quote-costing";

import { ToneDot } from "@/components/shared/column-helpers";
import { StatusTag } from "@/components/shared/StatusTag";

import type { PricingRequestStatus, RouteChangeStatus } from "../types";

/** The request's status as the back office shows every document's: a dot and its label (same look as `StatusDot`). */
export function PricingRequestStatusTag({ status }: { status: PricingRequestStatus }) {
  return (
    <ToneDot
      tone={PRICING_REQUEST_STATUS_TONES[status]}
      label={PRICING_REQUEST_STATUS_LABELS[status]}
    />
  );
}

export function RouteChangeStatusTag({ status }: { status: RouteChangeStatus }) {
  return (
    <StatusTag tone={ROUTE_CHANGE_STATUS_TONES[status]}>
      {ROUTE_CHANGE_STATUS_LABELS[status]}
    </StatusTag>
  );
}

export function OverdueTag() {
  return <StatusTag tone="danger">{PRICING_REQUEST_LABELS.overdue}</StatusTag>;
}
