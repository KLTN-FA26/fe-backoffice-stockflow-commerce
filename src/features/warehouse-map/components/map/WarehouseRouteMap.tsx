"use client";

import { useState } from "react";

import { UI_LABELS, WAREHOUSE_LOCATION_PERMISSIONS } from "@/constants";
import { useCan } from "@/lib/auth";

import { useWarehouseLayout } from "@/features/warehouse-map/queries";

import { Skeleton } from "@/components/ui/skeleton";

import { routeOrigin } from "../../route-line";
import { MapFrame } from "../shared/MapFrame";
import { MapCanvas2D } from "./MapCanvas2D";
import { RouteOverlay } from "./RouteOverlay";
import { RouteShelfBins } from "./RouteShelfBins";

import type { RouteMapPath } from "./RouteOverlay";
import type { RouteShelfRef } from "./RouteShelfBins";
import type { ReactNode } from "react";

const R = UI_LABELS.warehouseMap.route;
/** Khung bản đồ cố định trong cột trái trang chi tiết (420px) — đủ thấy cả kho ở zoom vừa khung. */
const FRAME_CLASS = "flex h-105 flex-col";
const NOTE_CLASS = "text-ink-tertiary text-xs";

function Legend({ path }: { path: RouteMapPath }) {
  const item = (dot: string, text: string) => (
    <span className="flex items-center gap-1.5">
      <span className={`size-2.5 ${dot}`} aria-hidden />
      {text}
    </span>
  );
  return (
    <div className={`${NOTE_CLASS} flex flex-wrap items-center gap-x-4 gap-y-1`}>
      {/* Lộ trình lấy hàng không có ô "Xuất phát" và chưa có điểm "đã xong" — chỉ chú thích thứ đang vẽ */}
      {path.start && item("bg-ink-primary rounded-(--r-sm)", R.legendStart)}
      {routeOrigin(path) !== null &&
        item("bg-bg-surface border-ink-primary rounded-full border-2", R.legendOrigin)}
      {item("bg-dot-info rounded-full", R.legendNext)}
      {path.stops.some((stop) => stop.state === "done") &&
        item("bg-dot-positive rounded-full", R.legendDone)}
    </div>
  );
}

/**
 * Lộ trình chuyến cất trên Kho Map 2D (docs 05 §4.5 bước 14): mặt bằng chỉ xem + lớp đường nối điểm dừng. Cần
 * `warehouse-locations:READ` để đọc bản đồ — thiếu quyền / lỗi tải thì chỉ hiện một dòng, danh sách điểm dừng vẫn dùng
 * được. Dữ liệu điểm dừng nhận qua props (feature cất hàng tính), trang ghép hai feature.
 */
export function WarehouseRouteMap({
  warehouseId,
  path,
  onTargetClick,
  shelfAction,
}: {
  warehouseId: string;
  path: RouteMapPath;
  /** Bấm bin cần tới trong khung kệ. */
  onTargetClick?: (locationCode: string) => void;
  /** Nút hành động cả kệ trong khung kệ. */
  shelfAction?: (shelf: RouteShelfRef) => ReactNode;
}) {
  const canRead = useCan(WAREHOUSE_LOCATION_PERMISSIONS.read);
  const layout = useWarehouseLayout(warehouseId, canRead);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const targets = path.targets ?? [];
  if (!canRead) return <p className={NOTE_CLASS}>{R.noRead}</p>;
  if (layout.isPending) return <Skeleton className="h-105 w-full rounded-(--card-radius)" />;
  if (!layout.data) return <p className={NOTE_CLASS}>{R.loadFailed}</p>;
  // Kệ đang bấm; chưa bấm (hoặc bấm chỗ trống) thì kệ của bin cần tới đầu tiên; bấm khu → chỉ còn gợi ý
  const shelf =
    layout.data.shelves.find((s) => s.id === selectedId) ??
    (selectedId === null
      ? layout.data.shelves.find((s) =>
          s.levels.some((l) => l.bins.some((b) => b.locationCode === targets[0]?.locationCode)),
        )
      : undefined);
  return (
    <section aria-label={R.label} className="space-y-2">
      <div className={FRAME_CLASS}>
        <MapFrame layout={layout.data}>
          {(controls) => (
            <MapCanvas2D
              layout={layout.data}
              selectedId={selectedId}
              onSelect={setSelectedId}
              controls={controls}
              overlay={
                <RouteOverlay
                  path={path}
                  shelves={layout.data.shelves}
                  mapExtent={Math.max(
                    layout.data.warehouse.mapWidth,
                    layout.data.warehouse.mapHeight,
                  )}
                />
              }
            />
          )}
        </MapFrame>
      </div>
      {targets.length > 0 &&
        (shelf ? (
          <RouteShelfBins
            shelf={shelf}
            targets={targets}
            onTargetClick={onTargetClick}
            shelfAction={shelfAction}
          />
        ) : (
          <p className={NOTE_CLASS}>{R.shelfHint}</p>
        ))}
      <Legend path={path} />
      <p className={NOTE_CLASS}>{R.note}</p>
    </section>
  );
}
