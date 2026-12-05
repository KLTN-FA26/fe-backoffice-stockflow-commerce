"use client";

import { useState } from "react";

import { LOAD_PLANNING_LABELS, UI_LABELS } from "@/constants";
import { vehicleTypeName } from "@/lib/domain/vehicle-type-name";
import { canDownloadLoadingSheet } from "@/features/load-planning/lifecycle";
import {
  buildBoxColorMap,
  orderByPackage,
  parcelNames,
} from "@/features/load-planning/lib/box-colors";
import {
  layoutsForItemTable,
  productNamesByPart,
  pickedOnTray,
  unplacedLinesOf,
  unplacedParcels,
} from "@/features/load-planning/plan-selectors";
import { Alert } from "@/components/shared/Alert";
import { CollapsibleRow } from "@/components/shared/MoreToggle";

import { VehicleItemTable } from "../report/VehicleItemTable";

import { DropVehicleDialog } from "./DropVehicleDialog";
import { EditInputsDialog } from "./EditInputsDialog";
import { UnplacedTray } from "./UnplacedTray";
import { VehiclePanel } from "./VehiclePanel";
import { VehicleFacts, VehicleSwitcher } from "./VehicleSwitcher";

import type { LoadPlanActions } from "@/features/load-planning/lifecycle";
import type { PlanDetail } from "@/features/load-planning/plan-types";
import type { PlanPreviewStarters } from "./usePlanPreview";
import type { Layout } from "@/features/load-planning/types";

const L = UI_LABELS.loadPlan.detail;

/**
 * Tab "Xếp xe": chọn xe → khung 3D + số liệu + tính lại xe; bảng số kiện theo xe; khay kiện chưa xếp kèm "đưa lại vào
 * xe". Bố cục các xe tải bằng MỘT query `layouts` (một bản đồ màu cho cả kế hoạch). Ghi lỗi thao tác qua `onNotice`.
 */
export function LoadingTab({
  plan,
  layouts,
  layoutsFailed,
  actions,
  onNotice,
  onAcknowledge,
  previewControls,
  previewing = false,
  onEditPlacements,
}: {
  plan: PlanDetail;
  layouts: readonly Layout[] | undefined;
  layoutsFailed: boolean;
  actions: LoadPlanActions;
  onNotice: (message: string | null) => void;
  onAcknowledge: () => void;
  /** "Tính lại xe" / "Đưa lại vào xe" / "Đổi loại xe / chế độ" chỉ tính ra kết quả chưa lưu (XEP-THU). */
  previewControls: PlanPreviewStarters;
  /** Đang xem kết quả chưa lưu: không có phiếu in của bản chưa lưu. */
  previewing?: boolean;
  /** Mở trình soạn xếp tay (nút chính của thanh công cụ xe khi `actions.editPlacements`). */
  onEditPlacements: () => void;
}) {
  const [seq, setSeq] = useState<number | null>(null);
  const [dropping, setDropping] = useState(false);
  const [editingInputs, setEditingInputs] = useState(false);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const tray = unplacedParcels(plan);
  const vehicle = plan.vehicles.find((v) => v.seq === seq) ?? plan.vehicles[0];
  const orders = orderByPackage(plan.packages, plan.shipments);
  const names = parcelNames(plan.packages);
  const colorMap = buildBoxColorMap(
    (layouts ?? []).flatMap((layout) => layout.boxes),
    orders,
  );
  const productNames = productNamesByPart(plan.packages);
  const typeNames = new Map(plan.vehicleTypes.map((t) => [t.vehicleTypeId, vehicleTypeName(t)]));
  // Chỉ kiện còn trên khay mới được gửi: kiện đã lên xe sau một lần tính lại phải rời lựa chọn
  const selected = pickedOnTray(picked, tray);

  const toggle = (id: string) =>
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="space-y-5">
      {layoutsFailed && <Alert tone="danger">{L.layoutsFailed}</Alert>}
      {vehicle ? (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <VehicleSwitcher
              vehicles={plan.vehicles}
              selectedSeq={vehicle.seq}
              onSelect={setSeq}
              typeNames={typeNames}
            />
            <VehicleFacts vehicle={vehicle} />
          </div>
          <VehiclePanel
            planId={plan.loadPlanId}
            vehicle={vehicle}
            layout={layouts?.find((layout) => layout.seq === vehicle.seq)}
            colorMap={colorMap}
            orders={orders}
            names={names}
            canDownloadSheet={canDownloadLoadingSheet(plan)}
            canRecalculate={actions.recalculateVehicle}
            canEditInputs={actions.editInputs}
            canEditPlacements={actions.editPlacements}
            onEditPlacements={onEditPlacements}
            onEditInputs={() => setEditingInputs(true)}
            canDrop={actions.dropVehicleSeqs.includes(vehicle.seq)}
            canPrint={!previewing}
            pending={previewControls.running}
            onRecalculate={() => previewControls.startVehicle(vehicle.seq)}
            onDrop={() => setDropping(true)}
            productNames={productNames}
          />
          {editingInputs && (
            <EditInputsDialog
              plan={plan}
              onClose={() => setEditingInputs(false)}
              onNotice={onNotice}
              preview={previewControls}
            />
          )}
          {dropping && <DropVehicleDialog vehicle={vehicle} onClose={() => setDropping(false)} />}
          {/* Một xe thì bảng chỉ lặp lại số liệu trên: ẩn hẳn. Từ hai xe: một dòng thu gọn, bấm mới mở (nội dung phụ) */}
          {layouts && plan.vehicles.length >= 2 && (
            <CollapsibleRow title={LOAD_PLANNING_LABELS.itemTable.title}>
              <VehicleItemTable
                layouts={layoutsForItemTable(layouts)}
                unplaced={unplacedLinesOf(tray)}
                productNames={productNames}
                hideTitle
              />
            </CollapsibleRow>
          )}
        </>
      ) : (
        <p className="text-ink-tertiary text-sm">{L.noVehicles}</p>
      )}
      <UnplacedTray
        parcels={tray}
        acknowledged={!!plan.unplacedAcknowledgement}
        canReturn={actions.recalculateVehicle}
        canAcknowledge={actions.acknowledge}
        vehicleSeq={vehicle?.seq ?? null}
        selected={selected}
        pending={previewControls.running}
        onToggle={toggle}
        onReturn={() =>
          vehicle &&
          previewControls.startVehicle(vehicle.seq, [...selected], () => setPicked(new Set()))
        }
        onAcknowledge={onAcknowledge}
      />
    </div>
  );
}
