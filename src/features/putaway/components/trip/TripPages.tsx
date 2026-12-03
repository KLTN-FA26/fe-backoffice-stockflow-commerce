"use client";

import { PUTAWAY_TRIP_LABELS, PUTAWAY_TRIP_PERMISSIONS, WORKSPACE_PATHS } from "@/constants";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { useWorkspaceHref, useWorkspaceWarehouse, WorkspaceRedirect } from "@/lib/workspace";
import { useCurrentTrip, useTrip } from "@/features/putaway/trip-queries";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { TripElsewhere } from "./TripElsewhere";
import { TripView } from "./TripView";

import type { TripRouteMapSlot } from "./TripView";

const L = PUTAWAY_TRIP_LABELS;

/** Về danh sách cất hàng của kho trong tab. */
function useBack() {
  return { href: useWorkspaceHref()(WORKSPACE_PATHS.putaway) };
}

function MyTripContent({ routeMap }: { routeMap?: TripRouteMapSlot }) {
  const query = useCurrentTrip();
  const back = useBack();
  const warehouse = useWorkspaceWarehouse();
  if (query.isPending) return <PageSkeleton variant="detail" />;
  if (query.isError) {
    return (
      <LoadErrorState
        error={query.error}
        copy={L.errorCopy}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  }
  const refetch = () => void query.refetch();
  // Chuyến hiện ra có h1 ở đầu trang (ObjectHeader); các nhánh khác giữ h1 sr-only cho screen reader
  if (query.data && query.data.warehouseId !== warehouse.id)
    return (
      <>
        <h1 className="sr-only">{L.myTrip}</h1>
        <TripElsewhere
          warehouseId={query.data.warehouseId}
          warehouseCode={query.data.warehouseCode}
          mine
        />
      </>
    );
  // Không có chuyến (vừa đóng xong, link cũ) → về danh sách Cất hàng; mở chuyến bằng nút "Chuyến cất hàng" ở đó
  return query.data ? (
    <TripView trip={query.data} onStale={refetch} routeMap={routeMap} />
  ) : (
    <WorkspaceRedirect prefix={warehouse.prefix} path={WORKSPACE_PATHS.putaway} />
  );
}

function TripContent({ tripId, routeMap }: { tripId: string; routeMap?: TripRouteMapSlot }) {
  const query = useTrip(tripId);
  const back = useBack();
  const warehouse = useWorkspaceWarehouse();
  useBreadcrumbLabel(tripId, query.data ? L.title : undefined);
  if (query.isPending) return <PageSkeleton variant="detail" />;
  if (!query.data) {
    return (
      <LoadErrorState
        error={query.error}
        copy={L.errorCopy}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (query.data.warehouseId !== warehouse.id)
    return (
      <>
        <h1 className="sr-only">{L.title}</h1>
        <TripElsewhere
          warehouseId={query.data.warehouseId}
          warehouseCode={query.data.warehouseCode}
          tripId={tripId}
          mine={false}
        />
      </>
    );
  return <TripView trip={query.data} onStale={() => void query.refetch()} routeMap={routeMap} />;
}

/** "Chuyến của tôi" (docs 05 §4.5): chuyến đang mở của người dùng, chưa có thì mở chuyến mới. */
export function MyTripPage({ routeMap }: { routeMap?: TripRouteMapSlot }) {
  // Trang con của Cất hàng: `Cất hàng / Chuyến của tôi` thay vì đoạn URL `trip`
  useBreadcrumbLabel(WORKSPACE_PATHS.myTrip.split("/").at(-1), L.myTrip);
  return (
    <div className="surface-soft surface-compact">
      <PermissionBoundary permissions={[PUTAWAY_TRIP_PERMISSIONS.read]} variant="detail">
        <MyTripContent routeMap={routeMap} />
      </PermissionBoundary>
    </div>
  );
}

/** Một chuyến theo id — để quản lý kho xem / đóng hộ chuyến bỏ dở của nhân viên khác (docs 05 §2). */
export function TripPage({ tripId, routeMap }: { tripId: string; routeMap?: TripRouteMapSlot }) {
  return (
    <div className="surface-soft surface-compact">
      <PermissionBoundary permissions={[PUTAWAY_TRIP_PERMISSIONS.read]} variant="detail">
        <TripContent tripId={tripId} routeMap={routeMap} />
      </PermissionBoundary>
    </div>
  );
}
