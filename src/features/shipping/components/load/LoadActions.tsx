"use client";

import Link from "next/link";
import { Boxes, ClipboardList, ShieldAlert, Truck } from "lucide-react";

import { ADMIN_ROUTES, LOAD_PLAN_PERMISSIONS, UI_LABELS } from "@/constants";
import { useCan } from "@/lib/auth";
import { hasLoadAction } from "@/features/shipping/lifecycle";
import { loadingSheetOf } from "@/features/shipping/loading-sheet-lifecycle";
import { Button } from "@/components/ui/button";

import { HandoverMissing } from "./HandoverMissing";
import { LoadingSheetButton } from "./LoadingSheetButton";
import { useShippingActor } from "../useShippingActor";

import type { AllowedLoadAction } from "@/features/shipping/lifecycle";
import type { Load } from "@/features/shipping/types";

const A = UI_LABELS.shipping.load.actions;
const CC = UI_LABELS.shipping.ftl.controlledCancel;
const PRIMARY =
  "bg-brand text-ink-inverse hover:bg-brand-hover hover:text-ink-inverse rounded-[var(--r-sm)]";

/** Nút "Xem sơ đồ xếp xe" nổi hơn nút viền thường: viền + chữ màu nhấn, đứng đầu hàng. */
const LAYOUT = "border-accent-text text-accent-text hover:text-accent-text";

/**
 * Nút hành động chính (góc phải-trên, mode-a §4.3): sơ đồ xếp xe (chuyến có kế hoạch), biên bản (xem / in), huỷ có kiểm soát, xác nhận bàn giao.
 * Gate theo `allowedLoadActions` (quyền + vai trò + trạng thái) — không rải if/else trong JSX.
 */
export function LoadActions({
  load,
  actions,
  onHandover,
  onControlledCancel,
}: {
  load: Load;
  actions: readonly AllowedLoadAction[];
  onHandover: () => void;
  /** Huỷ có kiểm soát một xe đang xếp hàng (SCRUM-474) — chỉ khi có quyền của quản lý kho. */
  onControlledCancel: () => void;
}) {
  const handover = hasLoadAction(actions, "handover");
  const controlledCancel = hasLoadAction(actions, "controlledCancel");
  const sheet = loadingSheetOf(load, useShippingActor());
  // Phiếu sơ đồ xếp của xe: trang in cần `fulfillment-load-plans:READ` (LoadSheetPrint) — thiếu quyền thì không hiện nút
  // dẫn vào trang 403. UI-only — Backend phải re-check.
  const canViewLayout = useCan(LOAD_PLAN_PERMISSIONS.read);
  const layoutHref =
    canViewLayout && load.loadPlanId && load.vehicleSeq != null
      ? ADMIN_ROUTES.loadPlans.print(load.loadPlanId, load.vehicleSeq)
      : null;
  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {layoutHref && (
          <Button variant="outline" size="sm" className={LAYOUT} asChild>
            <Link href={layoutHref}>
              <Boxes className="size-3.5" /> {A.viewLayout}
            </Link>
          </Button>
        )}
        {controlledCancel && (
          <Button variant="outline" size="sm" onClick={onControlledCancel}>
            <ShieldAlert className="size-3.5" /> {CC.cancelButton}
          </Button>
        )}
        {sheet && <LoadingSheetButton {...sheet} />}
        <Button variant="outline" size="sm" asChild>
          <Link href={ADMIN_ROUTES.loads.manifest(load.loadId)}>
            <ClipboardList className="size-3.5" /> {A.manifest}
          </Link>
        </Button>
        {handover && (
          <Button
            size="sm"
            className={PRIMARY}
            disabled={!!handover.disabledReason}
            title={handover.disabledReason}
            onClick={onHandover}
          >
            <Truck className="size-3.5" /> {A.handover}
          </Button>
        )}
      </div>
      {/* R7: vì sao nút khoá, nói ngay dưới nút chứ không chỉ ở `title` (S18-1, FE#291 U45 / U82) */}
      {handover && <HandoverMissing load={load} />}
    </div>
  );
}
