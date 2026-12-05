"use client";

import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import { todayIso } from "@/lib/date-range";
import { hasPermission, useMyPermissions } from "@/lib/auth";

import { Skeleton } from "@/components/ui/skeleton";

import { useWorkCounts } from "../../use-work-counts";
import { buildWorkAreas, isClearDay, summarize, urgentRows } from "../../work-home";
import { placedWorkRows, quickLinksFor } from "../../work-home-rows";
import { PermissionsError } from "./PermissionsError";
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
 * "Việc của bạn" kiểu C: một dòng đầu trang, dải "Làm ngay" (chỉ khi có quá hạn), lưới thẻ phân hệ cân đối (mọi hàng có
 * quyền, kể cả hàng 0 — bố cục cố định từ lúc tải), "Mở nhanh".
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
}

function WorkHomeBody({
  profile,
  rows,
  links,
  headerExtra,
  cleared,
  aboveCards,
}: WorkHomeBodyProps) {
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
          <>
            {/* Mọi hàng 0: chỉ thêm nhãn ngắn ở dòng đầu — lưới thẻ (số 0) vẫn hiện, không bị đẩy xuống */}
            {clear && <WorkHomeCleared {...cleared} />}
            <WorkSummaryLine
              summary={clear ? undefined : summarize(counts.states)}
              scope={L.scope[profile]}
            />
          </>
        }
        updatedAt={counts.updatedAt}
        isRefreshing={counts.isRefreshing}
        onRefresh={counts.refresh}
        extra={headerExtra}
      />
      {aboveCards}
      {urgent.length > 0 && <WorkUrgentStrip rows={urgent} />}
      <WorkGrid cells={cells} />
      <WorkQuickLinks links={links} className="mt-2" />
    </section>
  );
}
