"use client";

import { PUTAWAY_TRIP_LABELS, PUTAWAY_TRIP_STATUS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { useAuthStore } from "@/lib/auth/auth-store";
import { tripActions } from "@/features/putaway/trip-lifecycle";
import {
  useCloseTrip,
  useForceCloseTrip,
  useUnloadTripCarton,
} from "@/features/putaway/trip-mutations";

import { DETAIL_GRID_CLASS } from "@/components/shared/DetailSection";

import { HeldOrdersSection } from "../redelivery/HeldOrdersSection";
import { TripExecuteView } from "../redelivery/TripExecuteView";
import { TripCartTable } from "./TripCartTable";
import { TripCloseButton } from "./TripCloseButton";
import { TripInfoSection } from "./TripInfoSection";
import { TripLoadCard } from "./TripLoadCard";
import { TripLoadHeader } from "./TripLoadHeader";
import { TripSideNote } from "./TripSideNote";
import { tripCallbacks } from "./useTripAction";

import type { ReactNode } from "react";
import type { PutawayTrip } from "@/features/putaway/types";

/** Sơ đồ kho do trang ghép vào (feature bản đồ kho) — vắng thì chỉ có danh sách LPN. */
export type TripRouteMapSlot = (trip: PutawayTrip) => ReactNode;

const L = PUTAWAY_TRIP_LABELS;

/**
 * Màn một chuyến cất hàng (docs 05 §4.5, trang chi tiết style Vercel). LOADING (lập chuyến): quét LPN thủ công, đơn
 * hàng đang tạm giữ (WF-05 giao lại — panel LPN quét từng thùng / tất cả), thùng trên xe. IN_PROGRESS (thực hiện cất):
 * sơ đồ kho rộng cả trang, bên dưới danh sách LPN chọn ô kệ + "Cất hàng" / "Cất toàn bộ" — không còn ô nhập mã ô kệ /
 * LPN trên web (BE quét vẫn giữ cho máy quét). Đã kết thúc: thùng của chuyến + ghi chú. Gate qua `tripActions`.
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
  const close = useCloseTrip();
  const forceClose = useForceCloseTrip();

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
        <div className="mb-6">
          <HeldOrdersSection trip={trip} onStale={onStale} />
        </div>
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
  // Thực hiện cất (IN_PROGRESS): sơ đồ kho cả bề ngang, danh sách LPN bên dưới; chủ chuyến thao tác, người khác chỉ xem
  if (trip.status === PUTAWAY_TRIP_STATUS.IN_PROGRESS)
    return (
      <TripExecuteView
        trip={trip}
        map={routeMap?.(trip)}
        editable={actions.place}
        note={actions.place ? undefined : trip.operatorId !== me ? L.notMine : L.readOnly}
        onStale={onStale}
        actions={
          actions.place
            ? closeButton
            : actions.forceClose && (
                <TripCloseButton
                  trip={trip}
                  force
                  pending={forceClose.isPending}
                  onConfirm={(done) =>
                    forceClose.mutate({ tripId: trip.id }, tripCallbacks(onStale, done))
                  }
                />
              )
        }
      />
    );

  const side = (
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
          <TripCartTable cartons={trip.cartons} />
        </div>
        <div className="space-y-5">{side}</div>
      </div>
    </>
  );
}
