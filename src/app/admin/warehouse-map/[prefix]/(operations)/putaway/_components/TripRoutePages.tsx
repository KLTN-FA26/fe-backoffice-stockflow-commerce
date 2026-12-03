"use client";

import { MyTripPage, TripPage } from "@/features/putaway";
import { WarehouseLayoutMap } from "@/features/warehouse-map/components/map/WarehouseLayoutMap";

import type { PutawayTrip } from "@/features/putaway";

/**
 * Ghép hai feature cho màn chuyến cất (docs 05 §4.5): cất hàng chọn ô kệ cho từng thùng, bản đồ kho vẽ bố cục kho trên
 * Kho Map 2D. Từ WF-05 giao lại (2026-12-02) màn web chỉ hiện "Sơ đồ kho" — không lộ trình / "Nên tới tiếp" / nét đứt;
 * lộ trình lấy hàng (`PickingRoutePage`) giữ nguyên. Đặt ở tầng route vì feature không import feature khác; tách file
 * client vì trang server không truyền được hàm render sang component client.
 */
const routeMap = (trip: PutawayTrip) => <WarehouseLayoutMap warehouseId={trip.warehouseId} />;

export function MyTripRoutePage() {
  return <MyTripPage routeMap={routeMap} />;
}

export function TripRoutePage({ tripId }: { tripId: string }) {
  return <TripPage tripId={tripId} routeMap={routeMap} />;
}
