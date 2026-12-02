"use client";

import { Printer } from "lucide-react";
import Link from "next/link";

import { ADMIN_ROUTES, LOAD_PLAN_PRINT_LABELS, LOAD_PLANNING_LABELS, UI_LABELS } from "@/constants";
import { formatNumber, formatPercent } from "@/lib/format";
import { VehicleViewer } from "../viewer/VehicleViewer";
import { Button } from "@/components/ui/button";

import { ColorLegend } from "./ColorLegend";
import { LoadingSheetPdfButton } from "./LoadingSheetPdfButton";

import type { ColorMap } from "@/features/load-planning/lib/palette";
import type { PlanVehicle } from "@/features/load-planning/plan-types";
import type { Layout } from "@/features/load-planning/types";

const L = UI_LABELS.loadPlan.detail;

/**
 * Một xe: số liệu, khung 3D, chú giải màu, nút tính lại riêng xe (cần `:UPDATE` và kế hoạch PLANNED). Xe cần tính lại
 * (`needsRecalculation`) có huy hiệu ở bộ chọn xe và thông báo đầu trang — BE từ chối chốt cho tới khi tính lại.
 */
export function VehiclePanel({
  planId,
  vehicle,
  layout,
  colorMap,
  canDownloadSheet,
  canRecalculate,
  canEditInputs = false,
  canDrop,
  pending,
  onRecalculate,
  onEditInputs,
  onDrop,
  productNames,
}: {
  planId: string;
  vehicle: PlanVehicle;
  layout: Layout | undefined;
  colorMap: ColorMap;
  /** "Tải PDF": kế hoạch CONFIRMED / DISPATCHED (docs 09 §4.2 bước 5, §5.3). */
  canDownloadSheet: boolean;
  canRecalculate: boolean;
  /** "Đổi loại xe": cùng điều kiện với mục "Đổi loại xe / chế độ" ở menu `…` (`actions.editInputs`). */
  canEditInputs?: boolean;
  /** "Bỏ xe khỏi kế hoạch" (SCRUM-474 UNLOAD-DROP): xe còn PLANNED, mọi xe khác đã đi, có mã quyền huỷ có kiểm soát. */
  canDrop: boolean;
  pending: boolean;
  onRecalculate: () => void;
  onEditInputs?: () => void;
  onDrop: () => void;
  /** Tên sản phẩm theo SKU cho chú giải 3D. */
  productNames?: ReadonlyMap<string, string>;
}) {
  const stats: [string, string][] = [
    [L.vehicleParcels, formatNumber(vehicle.packageCount)],
    [L.vehicleFill, formatPercent(vehicle.volumeFillPct / 100, 1)],
    [L.vehicleWeightFill, formatPercent(vehicle.weightFillPct / 100, 1)],
  ];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <dl className="flex flex-wrap gap-x-6 gap-y-1">
          {stats.map(([label, value]) => (
            <div key={label}>
              <dt className="text-ink-tertiary text-xs">{label}</dt>
              <dd className="text-ink-primary text-[0.8125rem] font-medium tabular-nums">
                {value}
              </dd>
            </div>
          ))}
          {vehicle.load && (
            <div>
              <dt className="text-ink-tertiary text-xs">{L.dispatchLoad}</dt>
              <dd className="text-[0.8125rem]">
                <Link
                  href={ADMIN_ROUTES.loads.detail(vehicle.load.loadId)}
                  className="text-accent-text font-mono hover:underline"
                >
                  {vehicle.load.code}
                </Link>
              </dd>
            </div>
          )}
        </dl>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" asChild>
            <Link href={ADMIN_ROUTES.loadPlans.print(planId, vehicle.seq)}>
              <Printer className="size-3.5" /> {LOAD_PLAN_PRINT_LABELS.printButton}
            </Link>
          </Button>
          {canDownloadSheet && <LoadingSheetPdfButton planId={planId} seq={vehicle.seq} />}
          {canRecalculate && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={onRecalculate}
            >
              {L.actions.recalculate}
            </Button>
          )}
          {canEditInputs && onEditInputs && (
            <Button type="button" size="sm" variant="outline" onClick={onEditInputs}>
              {L.actions.changeVehicle}
            </Button>
          )}
          {canDrop && (
            <Button type="button" size="sm" variant="outline" onClick={onDrop}>
              {UI_LABELS.shipping.ftl.controlledCancel.drop.button}
            </Button>
          )}
        </div>
      </div>
      {layout ? (
        <>
          <VehicleViewer layout={layout} colorMap={colorMap} />
          <ColorLegend
            partNames={[...new Set(layout.boxes.map((box) => box.partName))].sort((a, b) =>
              a.localeCompare(b, "vi"),
            )}
            colorMap={colorMap}
            productNames={productNames}
          />
        </>
      ) : (
        <p className="text-ink-tertiary text-sm">{LOAD_PLANNING_LABELS.viewer.loading}</p>
      )}
    </div>
  );
}
