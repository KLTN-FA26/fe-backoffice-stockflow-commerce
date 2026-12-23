"use client";

import { PRODUCTION_ORDER_PERMISSIONS, PRODUCTION_SCHEDULE_PERMISSIONS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { MakeUpPanel } from "./draw-up/MakeUpPanel";
import { ProductionOrderList } from "./ProductionOrderList";
import { ProductionSchedule } from "./schedule/ProductionSchedule";

function Workspace() {
  const can = usePermissionChecker();
  return can(PRODUCTION_SCHEDULE_PERMISSIONS.viewPage) ? (
    <ProductionSchedule />
  ) : (
    <ProductionOrderList />
  );
}

/**
 * Trang Đơn sản xuất — một mục menu thay cho "Lịch sản xuất" + "Đơn sản xuất" trùng nhau. Có quyền xem lịch (docs 17
 * §4.12) → các tab Cần lập / Tiến độ đơn đang mở / Tất cả; không (Sale, Quản lý kho) → chỉ danh sách (§5.3).
 */
export function ProductionWorkspace() {
  return (
    <PermissionBoundary permissions={[PRODUCTION_ORDER_PERMISSIONS.viewPage]} variant="list">
      <Workspace />
      <MakeUpPanel />
    </PermissionBoundary>
  );
}
