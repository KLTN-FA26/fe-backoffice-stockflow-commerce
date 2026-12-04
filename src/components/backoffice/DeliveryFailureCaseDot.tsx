"use client";

import Link from "next/link";

import {
  ADMIN_ROUTES,
  DELIVERY_FAILURE_CASE_STATUS_DISPLAY,
  DELIVERY_FAILURE_CASE_STATUSES,
  DELIVERY_FAILURE_LABELS,
} from "@/constants";

import { EmptyCell } from "@/components/shared/column-helpers";
import { StatusDot } from "@/components/shared/StatusDot";

type CaseStatus = (typeof DELIVERY_FAILURE_CASE_STATUSES)[number];

const isCaseStatus = (value: string): value is CaseStatus =>
  DELIVERY_FAILURE_CASE_STATUSES.some((status) => status === value);

/**
 * Trạng thái ca giao thất bại của shipment hàng hoàn (WF-05, docs 17 §4.15 / §5.7) — chấm + nhãn Việt, bấm mở tab "Giao
 * hàng" của đơn (nơi Sale quyết). Dùng ở màn kho (Cách ly, Cất hàng): chỉ có id + status, không đủ dữ kiện để tách
 * "chờ hàng về" / "chờ release" như màn đơn — nhãn theo status gốc.
 */
export function DeliveryFailureCaseDot({
  status,
  orderId,
  title,
}: {
  status: string | null | undefined;
  orderId: string | null | undefined;
  title?: string;
}) {
  if (!status) return <EmptyCell />;
  const known = isCaseStatus(status);
  const dot = (
    <StatusDot
      domain="shipment"
      status={known ? DELIVERY_FAILURE_CASE_STATUS_DISPLAY[status] : status}
      label={known ? DELIVERY_FAILURE_LABELS.statusLabels[status] : status}
      size="sm"
    />
  );
  return orderId ? (
    <Link
      href={ADMIN_ROUTES.orders.deliveryFailureCases(orderId)}
      className="hover:underline"
      title={title}
    >
      {dot}
    </Link>
  ) : (
    dot
  );
}
