"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, UI_LABELS, WAREHOUSE_PERMISSIONS } from "@/constants";
import { WORKSPACE_ENTRY_LABELS } from "@/constants/labels-nav";
import { hasPermission, useAssignedWarehouses, useMyPermissions } from "@/lib/auth";

import { EmptyState } from "@/components/shared/EmptyState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

const W = UI_LABELS.warehouseMap.workspace;

/**
 * Trang đích của gốc tab "Kho" — `null` khi chưa biết (đang tải) hoặc không có trang để sang. Sidebar dùng luôn để link
 * "Kho" trỏ thẳng tới đích, khỏi qua trang gốc chuyển hướng (khung chờ đổi 2–3 lần = giật).
 */
export function useWorkspaceEntry() {
  const assigned = useAssignedWarehouses();
  const permissions = useMyPermissions();
  const none = assigned.scope === "restricted" && assigned.warehouses.length === 0;
  const only = assigned.scope === "restricted" && assigned.warehouses.length === 1;
  const toCatalogue = !assigned.isLoading && !only && !none;
  const catalogueDenied =
    toCatalogue &&
    permissions.isSuccess &&
    !hasPermission(permissions.data, WAREHOUSE_PERMISSIONS.viewPage);
  const target = assigned.isLoading
    ? null
    : only
      ? ADMIN_ROUTES.warehouseMap.of(assigned.warehouses[0]?.prefix ?? "")
      : // Quyền không tải được → vẫn sang Danh mục kho: trang đó tự báo lỗi / thiếu quyền
        toCatalogue && !permissions.isPending && !catalogueDenied
        ? ADMIN_ROUTES.warehouses.list
        : null;
  return { target, none: none && !assigned.isLoading, catalogueDenied };
}

/**
 * Gốc tab "Kho" (spec 2026-11-22 §5.3): người được gán đúng một kho vào thẳng kho đó; chưa được gán kho nào
 * → báo liên hệ quản trị; còn lại → Danh mục kho để chọn kho (bấm dòng kho). Người không mở được Danh mục kho
 * (`warehouse-warehouses:VIEW_PAGE`) nhận thông báo tại chỗ thay vì bị chuyển sang trang sẽ báo "không có quyền"
 * (HOP-DONG-API-1 §E1). UI-only — trang Danh mục kho và BE vẫn kiểm quyền.
 */
export function WorkspaceEntry() {
  const router = useRouter();
  const { target, none, catalogueDenied } = useWorkspaceEntry();

  useEffect(() => {
    if (target) router.replace(target);
  }, [router, target]);

  if (none) return <EmptyState title={W.noAssignmentTitle} />;
  if (catalogueDenied)
    return (
      <EmptyState
        title={WORKSPACE_ENTRY_LABELS.noCatalogueTitle}
        description={WORKSPACE_ENTRY_LABELS.noCatalogueDescription}
      />
    );
  return <PageSkeleton variant="list" />;
}
