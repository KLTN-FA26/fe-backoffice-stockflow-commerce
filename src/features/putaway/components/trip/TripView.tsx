"use client";

import { useState } from "react";

import { PUTAWAY_TRIP_LABELS, PUTAWAY_TRIP_STATUS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { useAuthStore } from "@/lib/auth/auth-store";
import { tripActions } from "@/features/putaway/trip-lifecycle";
import {
  useCloseTrip,
  useForceCloseTrip,
  useReassignTripCarton,
  useUnloadTripCarton,
} from "@/features/putaway/trip-mutations";

import { DETAIL_GRID_CLASS } from "@/components/shared/DetailSection";

import { TripCartTable } from "./TripCartTable";
import { TripCloseButton } from "./TripCloseButton";
import { TripInfoSection } from "./TripInfoSection";
import { TripLoadCard } from "./TripLoadCard";
import { TripLoadHeader } from "./TripLoadHeader";
import { TripPlaceCard } from "./TripPlaceCard";
import { TripRouteSection } from "./TripRouteSection";
import { TripSideNote } from "./TripSideNote";
import { tripCallbacks } from "./useTripAction";

import type { ReactNode } from "react";
import type { PutawayTrip } from "@/features/putaway/types";

/** Bản đồ lộ trình do trang ghép vào (feature bản đồ kho) — vắng thì chỉ có danh sách điểm dừng. */
export type TripRouteMapSlot = (trip: PutawayTrip) => ReactNode;

const L = PUTAWAY_TRIP_LABELS;

/**
 * Màn một chuyến cất hàng (docs 05 §4.5, trang chi tiết style Vercel). Trái: thông tin chuyến + thùng trên xe (LOADING
 * / đã kết thúc) hoặc lộ trình (IN_PROGRESS). Phải (góc trên): thẻ thao tác theo trạng thái — gate qua `tripActions`.
 */
export function TripView({
  trip,
  onStale,
  routeMap,
}: {
  trip: PutawayTrip;
  onStale: () => void;
  routeMap?: TripRouteMapSlot;
}) {
  const can = usePermissionChecker();
  const me = useAuthStore((state) => state.user?.userId);
  const actions = tripActions(trip, me, can);
  const unload = useUnloadTripCarton();
  const reassign = useReassignTripCarton();
  const close = useCloseTrip();
  const forceClose = useForceCloseTrip();
  const [reassigning, setReassigning] = useState<string | null>(null);

  const closeButton = (
    <TripCloseButton
      trip={trip}
      pending={close.isPending}
      onConfirm={(done) => close.mutate({ tripId: trip.id }, tripCallbacks(onStale, done))}
    />
  );
  const unloadCarton = (lpn: string) => {
    // Chặn bấm đúp: lần thứ hai sẽ báo "thùng không có trên xe"
    if (!unload.isPending) unload.mutate({ tripId: trip.id, lpn }, tripCallbacks(onStale));
  };

  // Đang xếp xe (chủ chuyến): thanh quét làm vùng chính, bảng thùng trên xe bên dưới; huỷ chuyến lên đầu trang
  if (actions.load)
    return (
      <>
        <TripLoadHeader
          trip={trip}
          action={
            <TripCloseButton
              trip={trip}
              compact
              pending={close.isPending}
              onConfirm={(done) => close.mutate({ tripId: trip.id }, tripCallbacks(onStale, done))}
            />
          }
        />
        <TripLoadCard trip={trip} departBlocked={actions.departBlocked} onStale={onStale} />
        <TripCartTable
          cartons={trip.cartons}
          onUnload={unloadCarton}
          unloadPending={unload.isPending}
        />
      </>
    );

  const endedText =
    trip.status === PUTAWAY_TRIP_STATUS.COMPLETED
      ? L.ended.COMPLETED
      : trip.status === PUTAWAY_TRIP_STATUS.CLOSED
        ? L.ended.CLOSED
        : null;
  const side = actions.place ? (
    <TripPlaceCard trip={trip} onStale={onStale} closeButton={closeButton} />
  ) : (
    <TripSideNote trip={trip} text={endedText ?? (trip.operatorId !== me ? L.notMine : L.readOnly)}>
      {actions.forceClose && (
        <TripCloseButton
          trip={trip}
          force
          pending={forceClose.isPending}
          onConfirm={(done) => forceClose.mutate({ tripId: trip.id }, tripCallbacks(onStale, done))}
        />
      )}
    </TripSideNote>
  );

  return (
    <>
      {/* Object page ERP (B10–B11): đầu trang + khung hồ sơ, rồi vùng làm việc */}
      <TripInfoSection trip={trip} />
      <div className={DETAIL_GRID_CLASS}>
        <div className="min-w-0 space-y-5">
          {trip.status === PUTAWAY_TRIP_STATUS.IN_PROGRESS ? (
            <TripRouteSection
              trip={trip}
              pendingLpn={reassigning}
              map={routeMap?.(trip)}
              onReassign={
                actions.place
                  ? (lpn) => {
                      setReassigning(lpn);
                      reassign.mutate(
                        { tripId: trip.id, lpn },
                        tripCallbacks(onStale, () => setReassigning(null)),
                      );
                    }
                  : undefined
              }
            />
          ) : (
            <TripCartTable cartons={trip.cartons} />
          )}
        </div>
        <div className="space-y-5">{side}</div>
      </div>
    </>
  );
}
