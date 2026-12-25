"use client";

import { ADMIN_ROUTES, LOAD_PLAN_PERMISSIONS, UI_LABELS } from "@/constants";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useCan, usePermissionChecker } from "@/lib/auth";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";

import { loadPlanActions } from "../lifecycle";

import { buildLoadPlanColumns } from "./list/columns";
import {
  LOAD_PLAN_COLUMN_KEYS,
  LOAD_PLAN_COLUMNS_STORAGE_KEY,
  LOAD_PLAN_LOCKED_COLUMNS,
} from "./list/constants";
import { LoadPlanFilters } from "./list/LoadPlanFilters";
import { LoadPlanListBody } from "./list/LoadPlanListBody";
import { useLoadPlanListState } from "./list/useLoadPlanListState";

const L = UI_LABELS.loadPlan;

function LoadPlanListContent() {
  const canRead = useCan(LOAD_PLAN_PERMISSIONS.read);
  const can = usePermissionChecker();
  const s = useLoadPlanListState(canRead);
  const canCreate = loadPlanActions(null, { can }).create;
  const columnState = useColumnVisibility(LOAD_PLAN_COLUMNS_STORAGE_KEY, LOAD_PLAN_COLUMN_KEYS, {
    locked: LOAD_PLAN_LOCKED_COLUMNS,
  });
  const columns = buildLoadPlanColumns().filter((column) =>
    columnState.visible.some((key) => key === column.key),
  );

  return (
    // Giao diện kiểu Vercel (`.surface-soft`): không title hiển thị — tên trang nằm ở breadcrumb topbar
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canCreate && (
        <HeaderActions>
          <HeaderCreateButton
            href={ADMIN_ROUTES.loadPlans.create}
            aria-label={L.createAria}
            tooltip={L.create}
          />
        </HeaderActions>
      )}
      {canRead && <LoadPlanFilters s={s} columns={columnState} />}
      <LoadPlanListBody s={s} columns={columns} />
    </div>
  );
}

/**
 * Danh sách kế hoạch xếp xe (docs 09 §4.2): lô giao nguyên xe chờ xuất → kế hoạch → chuyến xe. Vào trang cần
 * `fulfillment-load-plans:VIEW_PAGE`, xem cần `:READ`, lập mới cần `:CREATE` (UI-only — Backend phải re-check).
 */
export function LoadPlanList() {
  return (
    <PermissionBoundary permissions={[LOAD_PLAN_PERMISSIONS.viewPage]} variant="list">
      <LoadPlanListContent />
    </PermissionBoundary>
  );
}
