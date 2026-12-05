"use client";

import { ADMIN_HOME_LABELS, WORK_QUEUE_LABELS } from "@/constants/dashboard";

import { Button } from "@/components/ui/button";

import { DashboardKpis } from "../DashboardKpis";
import { RoleKpis } from "../RoleKpis";
import { AdminHome } from "./AdminHome";
import { WorkHome } from "./WorkHome";

import type { ReactNode } from "react";
import type { HomeView, HomeViewState } from "../../use-home-view";

interface HomeWorkProps {
  /** Trang chủ đang hiện (`useHomeView`), quyền đã tải. */
  view: HomeViewState & { home: HomeView };
  /** Số tin chat chưa đọc (badge dùng chung của sidebar) cho bố cục cũ của "Tất cả chức năng". */
  unreadChats?: number | undefined;
  /** Bố cục cũ hiện cả dải KPI vận hành (người không có "Tổng quan sàn kho" trên trang chủ). */
  withOperationalKpis: boolean;
  /** Khối của màn khác đặt trên các thẻ việc của hồ sơ (phần tài chính của Kế toán) — chỉ truyền cho trang chủ hồ sơ đó. */
  aboveCards?: ReactNode;
}

/**
 * Khối việc đầu trang chủ: trang quản trị, việc của một hồ sơ (§E1), hoặc việc kho và sản xuất (bố cục cũ nếu không có
 * hàng nào). Người quản trị đang xem việc của một vai trò có nút về trang quản trị.
 */
export function HomeWork({ view, unreadChats, withOperationalKpis, aboveCards }: HomeWorkProps) {
  const { home, isAdmin, viewChoices, setView } = view;
  if (home === "admin") return <AdminHome choices={viewChoices} onView={setView} />;
  const back = isAdmin && (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="text-ink-secondary h-7 px-2"
      onClick={() => setView(null)}
    >
      {ADMIN_HOME_LABELS.backToAdmin}
    </Button>
  );
  if (home !== "operations") {
    return <WorkHome profile={home} headerExtra={back} aboveCards={aboveCards} />;
  }
  return (
    <>
      <WorkHome
        profile="operations"
        // Bố cục cũ của "Tất cả chức năng" cho người không có hàng việc nào của bộ này
        fallback={<RoleKpis unreadChats={unreadChats} />}
        headerExtra={back}
        cleared={{ title: WORK_QUEUE_LABELS.cleared.operationsTitle }}
      />
      {/* Dải KPI vận hành vẫn cho người không có "Tổng quan sàn kho" trên trang chủ, như trước */}
      {withOperationalKpis && <DashboardKpis />}
    </>
  );
}
