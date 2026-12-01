"use client";

import { PUTAWAY_TRIP_LABELS, PUTAWAY_TRIP_STATUS } from "@/constants";
import { formatDateTime } from "@/lib/format";
import { statusLabelVi } from "@/lib/status-map";
import { tripProgress } from "@/features/putaway/trip-selectors";

import {
  LifecycleSteps,
  ObjectHeader,
  ProfileFact,
  ProfileFrame,
} from "@/components/shared/ObjectPage";
import { StatusDot } from "@/components/shared/StatusDot";

import type { PutawayTrip } from "@/features/putaway/types";

const L = PUTAWAY_TRIP_LABELS;
const S = PUTAWAY_TRIP_STATUS;
const MONO = "font-[family-name:var(--font-mono)] tabular-nums";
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

/**
 * Đầu trang + khung hồ sơ của một chuyến cất hàng (object page ERP — backoffice-erp-ui B10–B11): trạng thái (domain `move`),
 * vòng đời, người cất, tiến độ, mốc thời gian. Thùng trên xe / lộ trình và thẻ thao tác nằm ở vùng làm việc bên dưới.
 */
export function TripInfoSection({ trip }: { trip: PutawayTrip }) {
  const progress = tripProgress(trip);
  const { steps, current } = lifecycleOf(trip.status);
  return (
    <>
      <ObjectHeader
        name={L.title}
        statusInline
        status={<StatusDot domain="move" status={trip.status} size="sm" />}
        meta={trip.operatorName ?? undefined}
      />
      <ProfileFrame
        label={L.profile}
        head={<LifecycleSteps label={L.lifecycle} steps={steps} current={current} />}
      >
        <ProfileFact label={L.operator}>{trip.operatorName ?? "—"}</ProfileFact>
        <ProfileFact label={L.cartonCount}>
          <span className={MONO}>{progress.total}</span>
        </ProfileFact>
        <ProfileFact label={L.progress}>
          <span className={MONO}>{L.progressValue(progress.placed, progress.total)}</span>
        </ProfileFact>
        <ProfileFact label={L.warehouse}>
          {trip.warehouseName ?? trip.warehouseCode ?? "—"}
        </ProfileFact>
        <ProfileFact label={L.startFrom}>
          <span className={MONO}>{trip.startLocationCode ?? "—"}</span>
        </ProfileFact>
        <ProfileFact label={L.startedAt}>
          {trip.startedAt ? formatDateTime(trip.startedAt) : L.notStarted}
        </ProfileFact>
        <ProfileFact label={L.lastActivity}>{formatDateTime(trip.lastActivityAt)}</ProfileFact>
        <ProfileFact label={L.closedAt}>
          {trip.closedAt ? formatDateTime(trip.closedAt) : "—"}
        </ProfileFact>
      </ProfileFrame>
    </>
  );
}
