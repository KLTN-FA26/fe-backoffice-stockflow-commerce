/**
 * Demo display registry — labels only, never authorization.
 *
 * Re-exports the `RoleName` type from mock-data and provides the ROLES array
 * for display in the mock role switcher. Backend roles are identity/context only.
 *
 * Source: docs/00-system-overview §2 "Role Registry"
 */

import type { RoleName as SeedRoleName } from "@/lib/mock-data";

/**
 * Vai trò của mock-data (file khoá, không sửa được) + vai trò BE mới chưa có trong đó: `Driver` = BE `DRIVER`
 * ("Tài xế", kế hoạch giao hàng P1 — chưa có quyền nào, quyền app tài xế vào ở P4).
 */
export type RoleName = SeedRoleName | "Driver";

export const ROLES = [
  "System Admin",
  "Procurement Staff",
  "Warehouse Staff",
  "Warehouse Manager",
  "Inventory Planner",
  "QC Staff",
  "Accountant",
  "E-commerce Admin",
  "Sales Staff",
  "Order Coordinator",
  "Sales Manager",
  "Production Coordinator",
  "Driver",
] as const satisfies readonly RoleName[];
