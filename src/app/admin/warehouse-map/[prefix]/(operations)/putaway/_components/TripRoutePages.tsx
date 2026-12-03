"use client";

import { MyTripPage, TripPage, tripRoutePath } from "@/features/putaway";
import {
  RouteLegend,
  WarehouseRouteMap,
} from "@/features/warehouse-map/components/map/WarehouseRouteMap";

import type { PutawayTrip } from "@/features/putaway";

/**
 * Ghép hai feature cho màn chuyến cất (docs 05 §4.5 bước 14): cất hàng tính điểm dừng, bản đồ kho vẽ đường nối trên
 * Kho Map 2D. Đặt ở tầng route vì feature không import feature khác; tách file client vì trang server không truyền được
 * hàm render sang component client.
 */
// Chú thích ký hiệu lên thanh tiêu đề "Sơ đồ kho" thay vì dưới bản đồ
const routeMap = (trip: PutawayTrip) => {
  const path = tripRoutePath(trip);
  return {
    map: (
      <WarehouseRouteMap warehouseId={trip.warehouseId} path={path} legend={false} placeDetail />
    ),
    legend: <RouteLegend path={path} />,
  };
};

export function MyTripRoutePage() {
  return <MyTripPage routeMap={routeMap} />;
}

export function TripRoutePage({ tripId }: { tripId: string }) {
  return <TripPage tripId={tripId} routeMap={routeMap} />;
}
