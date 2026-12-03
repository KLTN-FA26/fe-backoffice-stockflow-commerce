"use client";

import Link from "next/link";

import { ADMIN_ROUTES, LOAD_PLAN_PERMISSIONS, UI_LABELS } from "@/constants";
import { useCan } from "@/lib/auth";
import { useLoadPlanCandidates } from "@/features/load-planning/queries";
import { Button } from "@/components/ui/button";

import type { PlanLoadSlotProps } from "@/features/fulfillment";

/**
 * Nút "Lập kế hoạch xếp xe" ở trạm kiểm thùng (WF-04 #8): hiện khi phiên có lô chờ xuất mà BE còn xem là ứng viên lập
 * kế hoạch của kho (`load-plan-candidates` chỉ trả lô mà mọi kiện chưa nằm trong kế hoạch nào) và người xem có quyền.
 * Mở màn lập mới điền sẵn kho + lô đầu tiên chưa vào kế hoạch. Lỗi tải danh sách → không hiện nút, không báo lỗi.
 * UI-only — Backend phải re-check (fulfillment-load-plans:READ / CREATE).
 */
export function PlanLoadLink({ warehouseId, shipments }: PlanLoadSlotProps) {
  const canCreate = useCan(LOAD_PLAN_PERMISSIONS.create);
  const canRead = useCan(LOAD_PLAN_PERMISSIONS.read);
  const canPlan = canCreate && canRead;
  const candidates = useLoadPlanCandidates(warehouseId, undefined, canPlan && shipments.length > 0);
  const unplanned = new Set((candidates.data ?? []).map((candidate) => candidate.shipmentId));
  const target = shipments.find((shipment) => unplanned.has(shipment.shipmentId));
  if (!canPlan || !target) return null;
  return (
    <Button
      asChild
      className="bg-brand text-ink-inverse hover:bg-brand-hover hover:text-ink-inverse h-11 rounded-[var(--r-sm)] px-4"
    >
      <Link href={ADMIN_ROUTES.loadPlans.createFor(warehouseId, target.shipmentId)}>
        {UI_LABELS.cartonCheck.complete.planLoad}
      </Link>
    </Button>
  );
}
