import {
  PRICING_REQUEST_LABELS,
  PRICING_REQUEST_STATUS_LABELS,
  ROUTE_CHANGE_STATUS_LABELS,
} from "@/constants/labels-pricing-request";
import { PRICING_REQUEST_STATUS_TONES, ROUTE_CHANGE_STATUS_TONES } from "@/constants/quote-costing";

import { StatusTag } from "@/components/shared/StatusTag";

import type { PricingRequestStatus, RouteChangeStatus } from "../types";

export function PricingRequestStatusTag({ status }: { status: PricingRequestStatus }) {
  return (
    <StatusTag tone={PRICING_REQUEST_STATUS_TONES[status]}>
      {PRICING_REQUEST_STATUS_LABELS[status]}
    </StatusTag>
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
