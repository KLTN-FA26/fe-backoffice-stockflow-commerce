"use client";

import { FREIGHT_OVERRUN_STATUS_LABELS } from "@/constants/labels-freight";

import { StatusDot } from "@/components/shared/StatusDot";

import type { FreightOverrunReviewReadStatus } from "../types";

/** Trạng thái yêu cầu duyệt: tone theo `lib/status-map` (wire value BE), nhãn riêng của màn. */
export function FreightOverrunStatusDot({ status }: { status: FreightOverrunReviewReadStatus }) {
  return (
    <StatusDot
      domain="shipment"
      status={status}
      label={FREIGHT_OVERRUN_STATUS_LABELS[status]}
      size="sm"
    />
  );
}
