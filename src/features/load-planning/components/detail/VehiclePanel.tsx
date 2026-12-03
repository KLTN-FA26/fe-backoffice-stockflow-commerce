"use client";

import { Printer } from "lucide-react";
import Link from "next/link";

import { ADMIN_ROUTES, LOAD_PLAN_PRINT_LABELS, LOAD_PLANNING_LABELS, UI_LABELS } from "@/constants";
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
  canPrint = true,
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
  /** Phiếu in đọc kế hoạch đang lưu: ẩn khi đang xem kết quả chưa lưu (XEP-THU). */
  canPrint?: boolean;
  pending: boolean;
  onRecalculate: () => void;
  onEditInputs?: () => void;
  onDrop: () => void;
  /** Tên sản phẩm theo SKU cho chú giải 3D. */
  productNames?: ReadonlyMap<string, string>;
}) {
  return (
    <div className="space-y-3">
      {/* Số liệu của xe (lấp đầy, tải trọng, chuyến xe) nằm cạnh nút chọn xe ở `VehicleSwitcher` — không lặp lại ở đây */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <div className="flex flex-wrap gap-2">
          {canPrint && (
            <Button type="button" size="sm" variant="outline" asChild>
              <Link href={ADMIN_ROUTES.loadPlans.print(planId, vehicle.seq)}>
                <Printer className="size-3.5" /> {LOAD_PLAN_PRINT_LABELS.printButton}
              </Link>
            </Button>
          )}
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
