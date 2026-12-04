"use client";

import { useWorkspaceWarehouse } from "@/lib/workspace";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { MoveCreatePage } from "@/features/move";
import { LocationPickMap } from "@/features/warehouse-map/components/map/LocationPickMap";

import type { DestinationMapProps } from "@/features/move";

// Bản đồ nằm dưới bảng lệnh: đủ cao để thấy cả kho
const MAP_FRAME_CLASS = "flex h-[480px] flex-col";

/**
 * Trang tạo lệnh di chuyển của kho trong tab. Ghép ở tầng route vì `features/move` và `features/warehouse-map` không
 * import nhau: bản đồ kho 2D chọn đích cho dòng đang chọn của bảng lệnh — tô nơi thùng đang nằm, bin gợi ý và đích (docs 11
 * §4.1 bước 1–2).
 */
export function MoveCreateOfTab({ title }: { title: string }) {
  const warehouseId = useWorkspaceWarehouse().id;
  // Breadcrumb "… / Di chuyển nội bộ / Tạo lệnh di chuyển" thay đoạn `create` của URL
  useBreadcrumbLabel("create", title);
  const destinationMap = (props: DestinationMapProps) => (
    <LocationPickMap warehouseId={warehouseId} frameClassName={MAP_FRAME_CLASS} {...props} />
  );
  return <MoveCreatePage destinationMap={destinationMap} />;
}
