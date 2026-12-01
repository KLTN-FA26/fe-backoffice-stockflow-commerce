"use client";

import { StatusDot } from "@/components/shared/StatusDot";

import type { FreightOverrunReviewReadStatus } from "../types";

/**
 * Trạng thái yêu cầu duyệt: tone và nhãn đều theo `lib/status-map` (wire value BE, domain `shipment` — nhãn riêng của
 * domain lấy từ `FREIGHT_OVERRUN_STATUS_LABELS`); `UNKNOWN` dùng nhãn chung "Không rõ".
 */
export function FreightOverrunStatusDot({ status }: { status: FreightOverrunReviewReadStatus }) {
  return <StatusDot domain="shipment" status={status} size="sm" />;
}
