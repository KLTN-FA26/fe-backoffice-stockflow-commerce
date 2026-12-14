"use client";

import { AttachedFilesCard } from "../files/AttachedFilesCard";

import type { Load } from "@/features/shipping/types";

/**
 * File vận đơn của chuyến cũ (trước XR-2, docs 09 §5.2 ⚠️): chỉ còn danh sách + tải xuống — hợp đồng P2 bỏ tải lên. Đọc cần
 * `fulfillment-shipments:READ` — màn chuyến đã đòi quyền đó.
 */
export function LoadWaybillFiles({ load }: { load: Pick<Load, "loadId"> }) {
  return <AttachedFilesCard kind="waybill" ownerId={load.loadId} canUpload={false} />;
}
