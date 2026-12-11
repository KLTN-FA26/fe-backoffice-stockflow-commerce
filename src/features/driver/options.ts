/**
 * Lựa chọn cho form hồ sơ tài xế: hạng bằng (tập BE nhận) và kho được gắn hồ sơ. Kho qua `lib/references` (không import
 * feature khác). Người gắn kho chỉ gắn cho kho được gán — UI-only, Backend phải re-check (BR-48).
 */

import { DRIVER_LICENSE_CLASS_LABELS, DRIVER_LICENSE_CLASSES } from "@/constants";

import type { AssignedWarehouses } from "@/lib/auth/assigned-warehouses";
import type { WarehouseOption } from "@/lib/references/warehouse-options";

export const LICENSE_CLASS_OPTIONS = DRIVER_LICENSE_CLASSES.map((value) => ({
  value,
  label: value,
  detail: DRIVER_LICENSE_CLASS_LABELS[value],
  keywords: [value, DRIVER_LICENSE_CLASS_LABELS[value]],
}));

export function isLicenseClass(value: string): value is (typeof DRIVER_LICENSE_CLASSES)[number] {
  return (DRIVER_LICENSE_CLASSES as readonly string[]).includes(value);
}

/** Kho người dùng được gắn hồ sơ: người gắn kho chỉ thấy kho được gán; phạm vi khác thấy mọi kho đang hoạt động. */
export function creatableWarehouses(
  all: readonly WarehouseOption[],
  assigned: Pick<AssignedWarehouses, "scope" | "warehouses">,
): WarehouseOption[] {
  if (assigned.scope !== "restricted") return [...all];
  const ids = new Set(assigned.warehouses.map((w) => w.id));
  return all.filter((w) => ids.has(w.warehouseId));
}
