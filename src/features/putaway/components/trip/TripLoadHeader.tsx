"use client";

import { PUTAWAY_TRIP_LABELS, PUTAWAY_TRIP_STATUS } from "@/constants";
import { formatDateTime } from "@/lib/format";
import { statusLabelVi } from "@/lib/status-map";

import { LifecycleSteps } from "@/components/shared/ObjectPage";
import { StatusDot } from "@/components/shared/StatusDot";

import type { ReactNode } from "react";
import type { PutawayTrip } from "@/features/putaway/types";

const L = PUTAWAY_TRIP_LABELS;
const S = PUTAWAY_TRIP_STATUS;
const FLOW = [S.LOADING, S.IN_PROGRESS, S.COMPLETED].map(
  (status) => statusLabelVi(status, "move") ?? status,
);

/**
 * Đầu trang khi đang xếp xe (LOADING, docs 05 §4.5): tiêu đề + trạng thái, một dòng người cất / kho / giờ hoạt động,
 * vòng đời mảnh ngay dưới. "Huỷ chuyến" là nút chữ nhỏ góc phải — không đứng ngang nút chính "Bắt đầu đi cất".
 * Các mốc còn trống ở giai đoạn này (xuất phát, bắt đầu đi, kết thúc) không hiện.
 */
export function TripLoadHeader({ trip, action }: { trip: PutawayTrip; action: ReactNode }) {
  const meta = [
    trip.operatorName,
    trip.warehouseName ?? trip.warehouseCode,
    L.activityAt(formatDateTime(trip.lastActivityAt)),
  ].filter(Boolean);
  return (
    <header className="mb-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-ink-primary font-[family-name:var(--font-display)] text-2xl leading-tight font-semibold tracking-tight">
              {L.title}
            </h1>
            <StatusDot domain="move" status={trip.status} size="sm" />
          </div>
          <p className="text-ink-secondary flex flex-wrap gap-x-4 gap-y-0.5 text-[0.8125rem]">
            {meta.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </p>
        </div>
        {action}
      </div>
      <LifecycleSteps label={L.lifecycle} steps={FLOW} current={0} />
    </header>
  );
}
