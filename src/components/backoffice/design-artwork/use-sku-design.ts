"use client";

import { DESIGN_PERMISSIONS, DESIGN_SNAPSHOT_PERMISSIONS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { usePermissionChecker } from "@/lib/auth";
import { useSnapshotPreview } from "@/lib/references/design-lookup";
import { useDesign } from "@/features/design-review";

import type { CustomerSkuItem } from "@/features/customer-sku";
import type { Design } from "@/features/design-review";

export type SkuDesign =
  /** Không có gì để hiện: SKU không gắn bản thiết kế, hoặc người xem không có quyền xem thiết kế nào. */
  | { status: "none" }
  | { status: "loading" }
  /** Bản thiết kế của khách do người khác phụ trách (BE trả 403 / 404): chỉ có ảnh nhỏ. */
  | { status: "notMine" }
  | { status: "failed"; retry: () => void }
  | { status: "ready"; design: Design; refresh: () => void };

const REFUSED = [403, 404];

/**
 * Bản thiết kế đã duyệt đứng sau một SKU khách (docs 01 §4.8): SKU chỉ giữ id bản chốt, bản xem trước của bản chốt mới nói
 * nó thuộc thiết kế nào. Quyền đọc thiết kế do BE xét theo khách phụ trách; UI chỉ hỏi khi vai có quyền đọc.
 */
export function useSkuDesign({ designSnapshotId, ownerCustomerId }: CustomerSkuItem): SkuDesign {
  const can = usePermissionChecker();
  const allowed =
    can(DESIGN_SNAPSHOT_PERMISSIONS.read) && can(DESIGN_PERMISSIONS.read) && !!designSnapshotId;
  const snapshot = useSnapshotPreview(designSnapshotId ?? "", ownerCustomerId, allowed);
  const designId = snapshot.data?.designId;
  const design = useDesign(designId, { enabled: allowed });

  // Ảnh nhỏ tự báo lỗi của bản chốt; không có id thiết kế thì không có gì để hỏi thêm.
  if (!allowed || snapshot.isError || (snapshot.data && !designId)) return { status: "none" };
  if (design.data)
    return { status: "ready", design: design.data, refresh: () => void design.refetch() };
  if (design.isError)
    return design.error instanceof ApiError && REFUSED.includes(design.error.status)
      ? { status: "notMine" }
      : { status: "failed", retry: () => void design.refetch() };
  return { status: "loading" };
}
