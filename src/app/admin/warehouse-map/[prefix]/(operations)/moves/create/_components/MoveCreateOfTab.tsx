"use client";

import { useWorkspaceWarehouse } from "@/lib/workspace";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { MoveCreatePage } from "@/features/move";
import { LocationPickMap } from "@/features/warehouse-map/components/map/LocationPickMap";

import type { DestinationMapProps } from "@/features/move";

// Bản đồ là chỗ chọn đích chính: cao gần hết màn (trừ topbar + thanh dưới), tối thiểu đủ thấy cả kho
const MAP_FRAME_CLASS = "flex h-[max(480px,calc(100vh-15rem))] flex-col";

/**
 * Trang tạo lệnh di chuyển của kho trong tab. Ghép ở tầng route vì `features/move` và `features/warehouse-map` không
 * import nhau: bản đồ kho 2D (cao, là chỗ chọn đích chính) tô nơi thùng đang nằm, bin gợi ý và vị trí đích (docs 11 §4.1
 * bước 1–2).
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
