"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Package } from "lucide-react";

import { PUTAWAY_TRIP_LABELS, PUTAWAY_TRIP_STATUS, WORKSPACE_PATHS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { useAuthStore } from "@/lib/auth/auth-store";
import { useWorkspaceHref } from "@/lib/workspace";
import { tripActions } from "@/features/putaway/trip-lifecycle";
import {
  useCloseTrip,
  useForceCloseTrip,
  useUnloadTripCarton,
} from "@/features/putaway/trip-mutations";

import { DetailSection } from "@/components/shared/DetailSection";

import { TripExecuteView } from "../redelivery/TripExecuteView";
import { TripCartList } from "./TripCartList";
import { TripCloseButton } from "./TripCloseButton";
import { TripInfoSection } from "./TripInfoSection";
import { TripLoadCard } from "./TripLoadCard";
import { tripCallbacks } from "./useTripAction";

import type { ReactNode } from "react";
import type { PutawayTrip } from "@/features/putaway/types";

/** Sơ đồ kho do trang ghép vào (feature bản đồ kho) — vắng thì chỉ có danh sách LPN. */
export type TripRouteMapSlot = (trip: PutawayTrip) => { map: ReactNode; legend?: ReactNode };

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
  const router = useRouter();
  const putawayHref = useWorkspaceHref()(WORKSPACE_PATHS.putaway);
  // Huỷ / đóng chuyến của mình → về danh sách Cất hàng; replace để Back không quay lại chuyến đã đóng
  const closeMine = (done: () => void) =>
    close.mutate(
      { tripId: trip.id },
      {
        ...tripCallbacks(onStale, done),
        onSuccess: () => {
          done();
          router.replace(putawayHref);
        },
      },
    );

  const closeButton = (
    <TripCloseButton trip={trip} pending={close.isPending} onConfirm={closeMine} />
  );
  const unloadCarton = (lpn: string) => {
    // Chặn bấm đúp: lần thứ hai sẽ báo "thùng không có trên xe"
    if (!unload.isPending) unload.mutate({ tripId: trip.id, lpn }, tripCallbacks(onStale));
  };

  // Đang xếp xe (chủ chuyến): thanh quét làm vùng chính, bảng thùng trên xe bên dưới; huỷ chuyến lên đầu trang
  if (actions.load)
    return (
      <>
        <TripInfoSection
          trip={trip}
          action={
            <TripCloseButton trip={trip} compact pending={close.isPending} onConfirm={closeMine} />
          }
        />
        {/* Bảng thùng trên xe bên trái, khung quét + Bắt đầu đi cất bên phải */}
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <TripCartList
            cartons={trip.cartons}
            onUnload={unloadCarton}
            unloadPending={unload.isPending}
          />
          <TripLoadCard trip={trip} departBlocked={actions.departBlocked} onStale={onStale} />
        </div>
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
        route={routeMap?.(trip)}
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

  // Chuyến đã kết thúc / của người khác / chỉ xem: danh sách thùng kiểu hàng, ghi chú + nút lên thanh tiêu đề
  const ended =
    trip.status === PUTAWAY_TRIP_STATUS.COMPLETED || trip.status === PUTAWAY_TRIP_STATUS.CLOSED;
  return (
    <>
      <TripInfoSection trip={trip} />
      <DetailSection
        bare
        title={L.cart.title}
        icon={Package}
        iconClassName="text-ink-primary"
        actions={
          <div className="flex items-center gap-3 [&_button]:w-auto">
            <span className="text-ink-secondary text-[0.8125rem]">
              {endedText ?? (trip.operatorId !== me ? L.notMine : L.readOnly)}
            </span>
            {actions.forceClose && (
              <TripCloseButton
                trip={trip}
                force
                pending={forceClose.isPending}
                onConfirm={(done) =>
                  forceClose.mutate({ tripId: trip.id }, tripCallbacks(onStale, done))
                }
              />
            )}
            {ended && (
              <Link
                href={putawayHref}
                className="border-border-default bg-bg-surface text-ink-primary hover:bg-bg-muted inline-flex h-(--action-h) items-center rounded-(--action-radius) border px-3 text-[0.8125rem] font-medium shadow-(--control-shadow)"
              >
                {L.ended.backToList}
              </Link>
            )}
          </div>
        }
      >
        <TripCartList cartons={trip.cartons} />
      </DetailSection>
    </>
  );
}
