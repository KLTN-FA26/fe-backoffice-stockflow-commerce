"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";

import { ADMIN_HOME_LABELS, WORK_QUEUE_LABELS } from "@/constants/dashboard";

import { useCan } from "@/lib/auth/components/Can";

import { Button } from "@/components/ui/button";

import { ADMIN_HOME_MARKER } from "../../admin-home";
import { DashboardKpis } from "../DashboardKpis";
import { RoleKpis } from "../RoleKpis";
import { AdminHome } from "./AdminHome";
import { WorkHome } from "./WorkHome";

import type { WorkProfileChoice, WorkProfileKey } from "@/components/backoffice/work-profiles";

const HOME_VIEWS = ["operations"] as const;

interface HomeWorkProps {
  profile: WorkProfileChoice;
  matching: readonly WorkProfileKey[];
  onProfileChange: (choice: WorkProfileChoice) => void;
  /** Số tin chat chưa đọc (badge dùng chung của sidebar) cho bố cục cũ của "Tất cả chức năng". */
  unreadChats?: number | undefined;
  /** Bố cục cũ hiện cả dải KPI vận hành (người không xem được "Tổng quan sàn kho"). */
  withOperationalKpis: boolean;
}

/** Người xem có trang chủ quản trị (theo quyền đặc trưng, không theo tên vai trò — UI-only, BE kiểm lại). */
export function useIsAdminHome(): boolean {
  return useCan(ADMIN_HOME_MARKER);
}

/**
 * Khối việc đầu trang chủ theo hồ sơ công việc: ba hồ sơ (§E1) → việc của hồ sơ; "Tất cả chức năng" → trang quản trị
 * cho người giữ quyền đặc trưng quản trị, còn lại → việc kho và sản xuất (bố cục cũ nếu không có hàng nào). Người quản
 * trị xem được trang việc kho / sản xuất qua `?view=operations` (chỉ trang này, menu không đổi).
 */
export function HomeWork({
  profile,
  matching,
  onProfileChange,
  unreadChats,
  withOperationalKpis,
}: HomeWorkProps) {
  const isAdmin = useIsAdminHome();
  const [view, setView] = useQueryState("view", parseAsStringLiteral(HOME_VIEWS));
  const back = (onClick: () => void) => (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="text-ink-secondary h-7 px-2"
      onClick={onClick}
    >
      {ADMIN_HOME_LABELS.backToAdmin}
    </Button>
  );
  if (profile !== "all")
    return (
      <WorkHome profile={profile} headerExtra={isAdmin && back(() => onProfileChange("all"))} />
    );
  if (isAdmin && view !== "operations")
    return (
      <AdminHome
        matching={matching}
        onProfileChange={onProfileChange}
        onViewOperations={() => void setView("operations")}
      />
    );
  return (
    <>
      <WorkHome
        profile="operations"
        // Bố cục cũ của "Tất cả chức năng" cho người không có hàng việc nào của bộ này
        fallback={<RoleKpis unreadChats={unreadChats} />}
        headerExtra={isAdmin && back(() => void setView(null))}
        cleared={{
          title: withOperationalKpis
            ? WORK_QUEUE_LABELS.cleared.operationsTitle
            : WORK_QUEUE_LABELS.cleared.operationsWithFloorTitle,
          description: WORK_QUEUE_LABELS.cleared.operationsDescription,
        }}
      />
      {/* Dải KPI vận hành vẫn cho người không xem được "Tổng quan sàn kho", như trước */}
      {withOperationalKpis && <DashboardKpis />}
    </>
  );
}
