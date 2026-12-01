import { Suspense } from "react";

import { AssistantShiftSummary } from "@/features/assistant/components/slots";
import { WarehouseMapView } from "@/features/warehouse-map/components/map/WarehouseMapView";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

/** Bản đồ kho 2D / 3D của kho có prefix trên URL (docs 06 §1, §4). */
export default async function WarehouseMapPage({
  params,
}: {
  params: Promise<{ prefix: string }>;
}) {
  const { prefix } = await params;
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      {/* Kế hoạch v2 §1b: tóm tắt đầu ca của trợ lý — tự ẩn khi cờ ASSISTANT_UI tắt / thiếu quyền / kho lạ */}
      <AssistantShiftSummary prefix={decodeURIComponent(prefix)} />
      <WarehouseMapView prefix={decodeURIComponent(prefix)} />
    </Suspense>
  );
}
