"use client";

import { QUOTE_PERMISSIONS, REPORTING_FINANCE_PERMISSIONS } from "@/constants";
import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import { todayIso } from "@/lib/date-range";
import { hasPermission, useMyPermissions } from "@/lib/auth";

import { Skeleton } from "@/components/ui/skeleton";

import { useSalesWorkHome } from "../../queries";
import { useWorkCounts } from "../../use-work-counts";
import { buildWorkAreas, isClearDay, splitIdle, summarize, urgentRows } from "../../work-home";
import { withAges, workRowAges } from "../../work-home-ages";
import { placedWorkRows, quickLinksFor } from "../../work-home-rows";
import { PermissionsError } from "./PermissionsError";
import { PricingWaitsBlock } from "./PricingWaitsBlock";
import { WorkAreaCard } from "./WorkAreaCard";
import { WorkGrid } from "./WorkGrid";
import { WorkHomeCleared } from "./WorkHomeCleared";
import { WorkHomeHeader } from "./WorkHomeHeader";
import { WorkIdleRows } from "./WorkIdleRows";
import { WorkQuickLinks } from "./WorkQuickLinks";
import { WorkSummaryLine } from "./WorkSummaryLine";
import { WorkUrgentStrip } from "./WorkUrgentStrip";

import type { ReactNode } from "react";
import type { PlacedRow } from "../../use-work-counts";
import type { WorkQuickLink } from "../../work-quick-links";
import type { WorkHomeProfile } from "../../work-queues";
import type { WorkCleared } from "./WorkHomeCleared";

interface WorkHomeProps {
  profile: WorkHomeProfile;
  /** Hiện thay khi người xem không có hàng việc nào của bộ (vd bố cục cũ của "Tất cả chức năng"). */
  fallback?: ReactNode;
  /** Nút phụ cạnh "Làm mới". */
  headerExtra?: ReactNode;
  /** Nhãn "hết việc" riêng của bộ (vd kho và sản xuất: việc theo kho vẫn ở "Tổng quan sàn kho"). */
  cleared?: WorkCleared;
  /** Khối của màn khác chen giữa dòng đầu trang và các thẻ việc (vd phần tài chính của Kế toán) — do trang truyền vào. */
  aboveCards?: ReactNode;
}

/**
 * "Việc của bạn" kiểu C: một dòng đầu trang, dải "Làm ngay" (chỉ khi có quá hạn), lưới thẻ phân hệ cân đối chỉ gồm hàng có
 * việc, "N mục không có việc ▾" cho các hàng 0, "Mở nhanh".
 * Quyền đang tải → khung chờ; tải quyền lỗi → báo và cho thử lại (không bao giờ hiện số 0 giả).
 */
export function WorkHome({
  profile,
  fallback = null,
  headerExtra,
  cleared,
  aboveCards,
}: WorkHomeProps) {
  const permissions = useMyPermissions();
  if (permissions.isPending) {
    return <Skeleton className="mb-4 h-40 rounded-[var(--card-radius)]" aria-busy="true" />;
  }
  if (permissions.isError) return <PermissionsError onRetry={() => void permissions.refetch()} />;
  const can = (code: Parameters<typeof hasPermission>[1]) => hasPermission(permissions.data, code);
  // "Sắp hết hạn" tính theo ngày làm việc Việt Nam, không theo múi giờ trình duyệt
  const rows = placedWorkRows(profile, todayIso(), can);
  if (rows.length === 0) {
    return (
      <>
        {aboveCards}
        {fallback}
      </>
    );
  }
  return (
    <WorkHomeBody
      profile={profile}
      rows={rows}
      links={quickLinksFor(profile, can)}
      headerExtra={headerExtra}
      cleared={cleared ?? DEFAULT_CLEARED}
      aboveCards={aboveCards}
      // HOP-DONG-API-A §3: `GET /sales/work-home` cần `sales-quotes:READ` — chỉ hồ sơ Kinh doanh (UI-only, BE kiểm lại)
      salesHome={profile === "sales" && can(QUOTE_PERMISSIONS.read)}
      // Trang chủ Kế toán đã có "Cần xử lý hôm nay" ở đầu trang (`aboveCards`) → không thêm dải "Làm ngay"
      showUrgent={!(profile === "finance" && aboveCards && can(REPORTING_FINANCE_PERMISSIONS.read))}
    />
  );
}

const DEFAULT_CLEARED: WorkCleared = { title: L.cleared.title };

interface WorkHomeBodyProps {
  profile: WorkHomeProfile;
  rows: readonly PlacedRow[];
  links: readonly WorkQuickLink[];
  headerExtra: ReactNode;
  cleared: WorkCleared;
  aboveCards: ReactNode;
  /** Đọc thêm thời gian chờ của hàng + khối yêu cầu xin giá đang chờ (trang việc của Sale). */
  salesHome: boolean;
  showUrgent: boolean;
}

function WorkHomeBody({
  profile,
  rows,
  links,
  headerExtra,
  cleared,
  aboveCards,
  salesHome,
  showUrgent,
}: WorkHomeBodyProps) {
  const counts = useWorkCounts(rows);
  const home = useSalesWorkHome(salesHome);
  // Tuổi của hàng chỉ là thông tin thêm: work-home lỗi / đang tải thì hàng vẫn đủ số, không có tuổi
  const states = withAges(counts.states, home.data ? workRowAges(home.data) : undefined);
  const clear = isClearDay(states);
  const urgent = showUrgent ? urgentRows(states) : [];
  const { active, idle } = splitIdle(states);
  const cells = buildWorkAreas(active).map(
    (model) =>
      function AreaCell(className: string) {
        return <WorkAreaCard key={model.area.key} model={model} className={className} />;
      },
  );
  return (
    <section aria-labelledby="work-home-title" className="mb-4">
      <WorkHomeHeader
        summary={
          <>
            {clear && <WorkHomeCleared {...cleared} />}
            <WorkSummaryLine
              summary={clear ? undefined : summarize(states)}
              scope={L.scope[profile]}
            />
          </>
        }
        updatedAt={counts.updatedAt}
        isRefreshing={counts.isRefreshing || (home.isFetching && !home.isPending)}
        onRefresh={() => {
          counts.refresh();
          if (salesHome) void home.refetch();
        }}
        extra={headerExtra}
      />
      {aboveCards}
      {urgent.length > 0 && <WorkUrgentStrip rows={urgent} />}
      <WorkGrid cells={cells} />
      <WorkIdleRows rows={idle} />
      {salesHome && <PricingWaitsBlock query={home} />}
      <WorkQuickLinks links={links} className="mt-2" />
    </section>
  );
}
