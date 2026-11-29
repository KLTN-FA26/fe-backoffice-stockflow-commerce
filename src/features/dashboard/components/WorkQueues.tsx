"use client";

import { DASHBOARD_LABELS } from "@/constants/dashboard";

import { todayIso } from "@/lib/date-range";
import { hasPermission, useMyPermissions } from "@/lib/auth";

import { Alert } from "@/components/shared/Alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { workQueueCards } from "../work-queues";
import { WorkQueueCard } from "./WorkQueueCard";

import type { WorkProfileKey } from "@/components/backoffice/work-profiles";

/**
 * Các thẻ việc của hồ sơ công việc (§E2). Hàng thiếu quyền thì ẩn (UI-only — BE kiểm lại), thẻ không còn hàng nào thì
 * ẩn. Quyền đang tải → khung chờ; tải quyền lỗi → báo và cho thử lại (không bao giờ hiện số 0 giả).
 */
export function WorkQueues({ profile }: { profile: WorkProfileKey }) {
  const permissions = useMyPermissions();
  if (permissions.isPending) {
    return <Skeleton className="mb-6 h-40 rounded-[var(--card-radius)]" aria-busy="true" />;
  }
  if (permissions.isError) {
    return (
      <div className="mb-6" role="alert">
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
  // "Sắp hết hạn" tính theo ngày làm việc Việt Nam, không theo múi giờ trình duyệt
  const cards = workQueueCards(profile, todayIso())
    .map((card) => ({
      ...card,
      rows: card.rows.filter((row) =>
        row.permissions.every((code) => hasPermission(permissions.data, code)),
      ),
    }))
    .filter((card) => card.rows.length > 0);
  if (cards.length === 0) return null;
  return (
    <div className="mb-6 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {cards.map((card) => (
        <WorkQueueCard key={card.key} card={card} />
      ))}
    </div>
  );
}
