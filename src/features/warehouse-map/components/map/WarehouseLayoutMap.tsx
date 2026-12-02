"use client";

import { useState } from "react";

import { UI_LABELS, WAREHOUSE_LOCATION_PERMISSIONS } from "@/constants";
import { useCan } from "@/lib/auth";

import { useWarehouseLayout } from "@/features/warehouse-map/queries";

import { Skeleton } from "@/components/ui/skeleton";

import { MapFrame } from "../shared/MapFrame";
import { MapCanvas2D } from "./MapCanvas2D";

const R = UI_LABELS.warehouseMap.route;
/** Khung rộng hơn khung lộ trình (420px): màn thực hiện cất dành cả bề ngang cho sơ đồ kho. */
const FRAME_CLASS = "flex h-[min(36rem,60vh)] min-h-80 flex-col";
const NOTE_CLASS = "text-ink-tertiary text-xs";

/**
 * Sơ đồ kho chỉ xem trên Kho Map 2D — bố cục kệ, ô kệ, khu — không vẽ lộ trình, điểm "Nên tới tiếp" hay đường nét đứt
 * (màn thực hiện cất hàng, WF-05 giao lại 2026-12-02: người dùng web chọn ô kệ trong danh sách thay vì đi theo lộ trình).
 * Lộ trình lấy hàng vẫn dùng `WarehouseRouteMap`. Thiếu `warehouse-locations:READ` / lỗi tải → một dòng, màn vẫn dùng
 * được.
 */
export function WarehouseLayoutMap({ warehouseId }: { warehouseId: string }) {
  const canRead = useCan(WAREHOUSE_LOCATION_PERMISSIONS.read);
  const layout = useWarehouseLayout(warehouseId, canRead);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  if (!canRead) return <p className={NOTE_CLASS}>{R.noRead}</p>;
  if (layout.isPending)
    return <Skeleton className="h-[min(36rem,60vh)] w-full rounded-(--card-radius)" />;
  if (!layout.data) return <p className={NOTE_CLASS}>{R.loadFailed}</p>;
  return (
    <div className={FRAME_CLASS}>
      <MapFrame layout={layout.data}>
        {(controls) => (
          <MapCanvas2D
            layout={layout.data}
            selectedId={selectedId}
            onSelect={setSelectedId}
            controls={controls}
          />
        )}
      </MapFrame>
    </div>
  );
}
