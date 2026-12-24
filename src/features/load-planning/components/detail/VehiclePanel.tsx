"use client";

import { useMemo } from "react";

import { Hand, Printer, RefreshCw, Repeat, Trash2 } from "lucide-react";

import { ADMIN_ROUTES, LOAD_PLAN_PRINT_LABELS, LOAD_PLANNING_LABELS, UI_LABELS } from "@/constants";
import { VehicleViewer } from "../viewer/VehicleViewer";
import { ActionTrigger } from "@/components/shared/ObjectActions";
import { SplitActions } from "@/components/shared/SplitActions";

import { hoverTags, legendRows } from "@/features/load-planning/lib/box-colors";

import { ColorLegend } from "./ColorLegend";
import { LoadingSheetPdfButton } from "./LoadingSheetPdfButton";

import type { NameByRef, OrderByRef } from "@/features/load-planning/lib/box-colors";
import type { ColorMap } from "@/features/load-planning/lib/palette";
import type { PlanVehicle } from "@/features/load-planning/plan-types";
import type { Layout } from "@/features/load-planning/types";

const L = UI_LABELS.loadPlan.detail;

const NO_ORDERS: OrderByRef = new Map();
const NO_NAMES: NameByRef = new Map();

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
  canEditPlacements = false,
  canDrop,
  canPrint = true,
  pending,
  onRecalculate,
  onEditInputs,
  onEditPlacements,
  onDrop,
  productNames,
  orders = NO_ORDERS,
  names = NO_NAMES,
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
  /**
   * "Chỉnh xếp tay": nút chính của thanh công cụ — cùng điều kiện với mục "Chỉnh xếp tay" ở menu `…` của đầu trang
   * (`actions.editPlacements`: PLANNED, còn xe, có `:UPDATE`). Không được phép → nút chính là "In phiếu xếp hàng".
   */
  canEditPlacements?: boolean;
  pending: boolean;
  onRecalculate: () => void;
  onEditInputs?: () => void;
  onEditPlacements?: () => void;
  onDrop: () => void;
  /** Tên sản phẩm theo SKU cho chú giải 3D. */
  productNames?: ReadonlyMap<string, string>;
  /** Số đơn của từng kiện (theo id kiện) — khoá màu 3D và dòng chú giải. */
  orders?: OrderByRef;
  /** LPN (hoặc mã nhãn) của từng kiện theo id kiện — nhãn rê chuột và chú giải. */
  names?: NameByRef;
}) {
  const tags = useMemo(() => hoverTags(names, orders), [names, orders]);
  const print = (
    <ActionTrigger
      icon={Printer}
      label={LOAD_PLAN_PRINT_LABELS.printButton}
      href={ADMIN_ROUTES.loadPlans.print(planId, vehicle.seq)}
      newTab
    />
  );
  const editManually = (
    <ActionTrigger icon={Hand} label={UI_LABELS.loadPlan.editor.open} onClick={onEditPlacements} />
  );
  const recalculate = (
    <ActionTrigger
      icon={RefreshCw}
      label={L.actions.recalculate}
      disabled={pending}
      onClick={onRecalculate}
    />
  );
  const editPlacements = canEditPlacements && !!onEditPlacements;
  // Đang xem kết quả chưa lưu (XEP-THU): phiếu in đọc kế hoạch đang lưu nên không hiện; xe không còn thao tác nào thì thôi
  const primary = editPlacements ? editManually : canPrint ? print : null;
  const menuHasItems =
    editPlacements ||
    canRecalculate ||
    canDownloadSheet ||
    (canEditInputs && !!onEditInputs) ||
    canDrop;
  return (
    <div className="space-y-3">
      {/* Số liệu của xe (lấp đầy, tải trọng, chuyến xe) nằm cạnh nút chọn xe ở `VehicleSwitcher` — không lặp lại ở đây */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        {/* Nút split (backoffice-erp-ui mục 24): được chỉnh xếp tay → chính là "Chỉnh xếp tay"; không thì "In phiếu xếp
            hàng". Còn lại trong "▾" (tính lại xe, in, tải PDF, đổi loại xe), việc phá huỷ (bỏ xe) đỏ ở cuối. */}
        {primary && (
          <SplitActions
            quiet
            menuLabel={L.vehicleMoreActions}
            hasMenu={menuHasItems}
            primary={primary}
          >
            {canRecalculate && recalculate}
            {editPlacements && canPrint && print}
            {canDownloadSheet && <LoadingSheetPdfButton planId={planId} seq={vehicle.seq} />}
            {canEditInputs && onEditInputs && (
              <ActionTrigger icon={Repeat} label={L.actions.changeVehicle} onClick={onEditInputs} />
            )}
            {canDrop && (
              <ActionTrigger
                icon={Trash2}
                danger
                label={UI_LABELS.shipping.ftl.controlledCancel.drop.button}
                onClick={onDrop}
              />
            )}
          </SplitActions>
        )}
      </div>
      {layout ? (
        <>
          <VehicleViewer layout={layout} colorMap={colorMap} tags={tags} />
          <ColorLegend
            rows={legendRows(layout.boxes, orders, colorMap, names)}
            productNames={productNames}
          />
        </>
      ) : (
        <p className="text-ink-tertiary text-sm">{LOAD_PLANNING_LABELS.viewer.loading}</p>
      )}
    </div>
  );
}
