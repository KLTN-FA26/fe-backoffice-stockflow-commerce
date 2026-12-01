"use client";

import { useState } from "react";

import { WORKSPACE_PATHS } from "@/constants";
import { CYCLE_COUNT_PERMISSIONS } from "@/constants/permissions";

import { usePermissionChecker } from "@/lib/auth";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { InWorkspaceWarehouse } from "@/lib/workspace";

import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { canCountCycleCount } from "../cycle-count-lifecycle";
import { useCycleCount } from "../cycle-count-queries";
import { recountableLines } from "../cycle-count-selectors";
import { CycleCountActions } from "./CycleCountActions";
import { CycleCountHeader } from "./CycleCountHeader";
import { CycleCountLines } from "./CycleCountLines";
import { CycleCountScan } from "./CycleCountScan";
import { InventoryError, InventoryOffline } from "./InventoryFeedback";
import { InventoryPermissionGate } from "./InventoryPermissionGate";

import type { CycleCount, CycleCountLine } from "../cycle-count-types";

export function CycleCountDetail({ id }: { id: string }) {
  return (
    <InventoryPermissionGate
      allOf={[CYCLE_COUNT_PERMISSIONS.viewPage, CYCLE_COUNT_PERMISSIONS.read]}
    >
      <CycleCountDetailContent id={id} />
    </InventoryPermissionGate>
  );
}

function CycleCountDetailContent({ id }: { id: string }) {
  const query = useCycleCount(id);
  // Breadcrumb hiện mã phiếu kiểm kê thay đoạn UUID trên URL
  useBreadcrumbLabel(id, query.data?.countNumber);
  if (query.isLoading) return <PageSkeleton variant="detail" />;
  if (query.isError)
    return <InventoryError error={query.error} retry={() => void query.refetch()} />;
  if (!query.data) return null;
  // Phiếu của kho khác kho trên URL → chuyển sang đúng kho (spec 2026-11-22 §2)
  return (
    <InWorkspaceWarehouse
      warehouseId={query.data.warehouseId}
      path={WORKSPACE_PATHS.cycleCount(id)}
    >
      <CycleCountSheet count={query.data} busy={query.isFetching} />
    </InWorkspaceWarehouse>
  );
}

function CycleCountSheet({ count, busy }: { count: CycleCount; busy: boolean }) {
  const can = usePermissionChecker();
  const canCount = canCountCycleCount(count.status, can);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  // Chỉ các dòng có điều chỉnh bị từ chối đếm lại được; quản lý chọn trên phiếu đã nộp (docs 20 §4.2 d11).
  const selectable = new Set(recountableLines(count.lines).map((line) => line.id));
  const selected = new Set([...picked].filter((lineId) => selectable.has(lineId)));
  const toggle = (line: CycleCountLine) => {
    const next = new Set(selected);
    if (!next.delete(line.id)) next.add(line.id);
    setPicked(next);
  };
  return (
    // Object page ERP kiểu Vercel (`.surface-soft`, backoffice-erp-ui B10–B11): đầu trang có mã phiếu + trạng thái + việc
    // chuyển trạng thái, khung hồ sơ, rồi bảng dòng đếm hiện thẳng.
    <div className="surface-soft surface-compact" aria-busy={busy}>
      <InventoryOffline />
      <CycleCountHeader
        count={count}
        actions={<CycleCountActions count={count} recountLineIds={[...selected]} />}
      />
      <div className="space-y-[var(--card-pad)]">
        {canCount && <CycleCountScan count={count} />}
        <CycleCountLines
          count={count}
          canCount={canCount}
          recount={{
            enabled: selectable.size > 0 && can(CYCLE_COUNT_PERMISSIONS.approve),
            selectable,
            selected,
          }}
          onToggleRecount={toggle}
        />
      </div>
    </div>
  );
}
