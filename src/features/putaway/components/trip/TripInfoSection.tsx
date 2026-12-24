"use client";

import { PUTAWAY_TRIP_LABELS, PUTAWAY_TRIP_STATUS } from "@/constants";
import { formatDateTime } from "@/lib/format";
import { statusLabelVi } from "@/lib/status-map";
import { tripProgress } from "@/features/putaway/trip-selectors";

import { LifecycleSteps } from "@/components/shared/ObjectPage";
import { StatusDot } from "@/components/shared/StatusDot";

import type { ReactNode } from "react";
import type { PutawayTrip } from "@/features/putaway/types";

const L = PUTAWAY_TRIP_LABELS;
const S = PUTAWAY_TRIP_STATUS;
const MONO = "text-ink-primary font-[family-name:var(--font-mono)] tabular-nums";
const stepLabel = (status: string) => statusLabelVi(status, "move") ?? status;

/** Vòng đời chuyến (docs 05 §4.5): Đang chất → Đang đi → Hoàn tất; đóng sớm (CLOSED) là nhánh riêng. */
function lifecycleOf(status: PutawayTrip["status"]) {
  if (status === S.CLOSED)
    return { steps: [stepLabel(S.LOADING), stepLabel(S.CLOSED)], current: 2 };
  const flow: string[] = [S.LOADING, S.IN_PROGRESS, S.COMPLETED];
  return {
    steps: flow.map(stepLabel),
    current: status === S.COMPLETED ? flow.length : Math.max(flow.indexOf(status), 0),
  };
}

/** "Nhãn giá trị" trên dòng thông tin; giá trị trống thì bỏ cả mục. */
function fact(label: string, value: ReactNode, mono = false) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <span key={label}>
      {label} <span className={mono ? MONO : "text-ink-primary"}>{value}</span>
    </span>
  );
}

/**
 * Đầu trang của một chuyến cất hàng (docs 05 §4.5), mọi trạng thái: tiêu đề + trạng thái (domain `move`), một dòng
 * thông tin (người cất, kho, tiến độ, xuất phát, mốc thời gian — mục trống không hiện), vòng đời nằm thẳng trên nền
 * trang, không đóng khung. `action` (Huỷ / Đóng chuyến) ở góc phải.
 */
export function TripInfoSection({ trip, action }: { trip: PutawayTrip; action?: ReactNode }) {
  const progress = tripProgress(trip);
  const { steps, current } = lifecycleOf(trip.status);
  const meta = [
    trip.operatorName && <span key="operator">{trip.operatorName}</span>,
    // Tên kho đã có chữ "Kho" — chỉ mã kho mới cần nhãn
    trip.warehouseName ? (
      <span key="warehouse">{trip.warehouseName}</span>
    ) : (
      fact(L.warehouse, trip.warehouseCode)
    ),
    trip.status !== S.LOADING &&
      fact(L.progress, L.progressValue(progress.placed, progress.total), true),
    fact(L.startFrom, trip.startLocationCode, true),
    fact(L.startedAt, trip.startedAt && formatDateTime(trip.startedAt)),
    fact(L.activityAt, formatDateTime(trip.lastActivityAt)),
    fact(L.closedAt, trip.closedAt && formatDateTime(trip.closedAt)),
  ].filter(Boolean);
  return (
    <header className="mb-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <h1 className="text-ink-primary font-[family-name:var(--font-display)] text-2xl leading-tight font-semibold tracking-tight">
            {L.title}
          </h1>
          <p className="text-ink-secondary flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem]">
            <StatusDot domain="move" status={trip.status} size="sm" />
            {meta}
          </p>
        </div>
        {action}
      </div>
      <LifecycleSteps label={L.lifecycle} steps={steps} current={current} />
    </header>
  );
}
