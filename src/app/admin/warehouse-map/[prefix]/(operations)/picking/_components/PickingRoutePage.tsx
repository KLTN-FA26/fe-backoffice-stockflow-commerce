"use client";

import { PickingDetail } from "@/features/fulfillment/components/PickingDetail";
import { WarehouseRouteMap } from "@/features/warehouse-map/components/map/WarehouseRouteMap";

import type { PickRouteMapSlot } from "@/features/fulfillment/components/picking/PickRouteSection";

/**
 * Ghép hai feature cho màn lấy hàng (docs 07 §1, BR-03.3, C17): xuất kho lấy điểm dừng, bản đồ kho vẽ đường trên Kho
 * Map 2D — như lượt cất (`putaway/_components/TripRoutePages.tsx`). Tách file client vì trang server không truyền được
 * hàm render sang component client.
 */
const routeMap: PickRouteMapSlot = (warehouseId, path, handlers) => (
  <WarehouseRouteMap
    warehouseId={warehouseId}
    path={path}
    legend={false}
    onTargetClick={handlers?.onTargetClick}
    shelfAction={handlers?.shelfAction}
  />
);

export function PickingRoutePage({ id }: { id: string }) {
  return <PickingDetail id={id} routeMap={routeMap} />;
}
