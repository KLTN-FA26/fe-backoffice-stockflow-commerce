"use client";

import { DASHBOARD_LABELS, WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import { todayIso } from "@/lib/date-range";
import { hasPermission, useMyPermissions } from "@/lib/auth";

import { Alert } from "@/components/shared/Alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { useWorkCounts } from "../../use-work-counts";
import { buildWorkAreas, isClearDay, summarize, urgentRows } from "../../work-home";
import { placedWorkRows, quickLinksFor } from "../../work-home-rows";
import { WorkAreaCard } from "./WorkAreaCard";
import { WorkGrid } from "./WorkGrid";
import { WorkHomeCleared } from "./WorkHomeCleared";
import { WorkHomeHeader } from "./WorkHomeHeader";
import { WorkQuickLinks } from "./WorkQuickLinks";
import { WorkSummaryLine } from "./WorkSummaryLine";
import { WorkUrgentStrip } from "./WorkUrgentStrip";

import type { ReactNode } from "react";
import type { PlacedRow } from "../../use-work-counts";
import type { WorkQuickLink } from "../../work-quick-links";
import type { WorkHomeProfile } from "../../work-queues";

interface WorkHomeProps {
  profile: WorkHomeProfile;
  /** Hiện thay khi người xem không có hàng việc nào của bộ (vd bố cục cũ của "Tất cả chức năng"). */
  fallback?: ReactNode;
  /** Nút phụ cạnh "Làm mới". */
  headerExtra?: ReactNode;
}

/**
 * "Việc của bạn" kiểu C: một dòng đầu trang, dải "Làm ngay" (chỉ khi có quá hạn), lưới thẻ phân hệ cân đối, "Mở nhanh".
 * Quyền đang tải → khung chờ; tải quyền lỗi → báo và cho thử lại (không bao giờ hiện số 0 giả).
 */
export function WorkHome({ profile, fallback = null, headerExtra }: WorkHomeProps) {
  const permissions = useMyPermissions();
  if (permissions.isPending) {
    return <Skeleton className="mb-4 h-40 rounded-[var(--card-radius)]" aria-busy="true" />;
  }
  if (permissions.isError) {
    return (
      <div className="mb-4" role="alert">
        <Alert tone="warning">
          {DASHBOARD_LABELS.permissionsError}{" "}
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0"
            onClick={() => void permissions.refetch()}
          >
            {DASHBOARD_LABELS.retry}
          </Button>
        </Alert>
      </div>
    );
  }
  const can = (code: Parameters<typeof hasPermission>[1]) => hasPermission(permissions.data, code);
  // "Sắp hết hạn" tính theo ngày làm việc Việt Nam, không theo múi giờ trình duyệt
  const rows = placedWorkRows(profile, todayIso(), can);
  if (rows.length === 0) return <>{fallback}</>;
  return (
    <WorkHomeBody
      profile={profile}
      rows={rows}
      links={quickLinksFor(profile, can)}
      headerExtra={headerExtra}
    />
  );
}

interface WorkHomeBodyProps {
  profile: WorkHomeProfile;
  rows: readonly PlacedRow[];
  links: readonly WorkQuickLink[];
  headerExtra: ReactNode;
}

function WorkHomeBody({ profile, rows, links, headerExtra }: WorkHomeBodyProps) {
  const counts = useWorkCounts(rows);
  const clear = isClearDay(counts.states);
  const urgent = urgentRows(counts.states);
  const cells = buildWorkAreas(counts.states).map(
    (model) =>
      function AreaCell(className: string) {
        return <WorkAreaCard key={model.area.key} model={model} className={className} />;
      },
  );
  return (
    <section aria-labelledby="work-home-title" className="mb-4">
      <WorkHomeHeader
        summary={
          <WorkSummaryLine
            summary={clear ? undefined : summarize(counts.states)}
            scope={L.scope[profile]}
          />
        }
        updatedAt={counts.updatedAt}
        isRefreshing={counts.isRefreshing}
        onRefresh={counts.refresh}
        extra={headerExtra}
      />
      {clear ? (
        <WorkHomeCleared links={links} />
      ) : (
        <>
          {urgent.length > 0 && <WorkUrgentStrip rows={urgent} />}
          <WorkGrid cells={cells} />
          <WorkQuickLinks links={links} className="mt-2" />
        </>
      )}
    </section>
  );
}
