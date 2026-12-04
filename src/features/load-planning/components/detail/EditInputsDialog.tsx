"use client";

import { useState } from "react";

import { UI_LABELS, VEHICLE_TYPE_STATUS } from "@/constants";
import { planInputsSchema } from "@/features/load-planning/input-schemas";
import { fillLineOptions, fillLinesToSend } from "@/features/load-planning/plan-selectors";
import {
  useActiveVehicleTypes,
  useLoadPlan,
  useLoadPlanCandidates,
} from "@/features/load-planning/queries";
import { Alert } from "@/components/shared/Alert";
import { DialogScrollArea } from "@/components/shared/DialogScrollArea";
import { FormDialogBody } from "@/components/shared/FormDialog";
import { LayeredDialogContent } from "@/components/shared/LayeredDialogContent";
import { Dialog } from "@/components/ui/dialog";

import { PlanInputsFields } from "../create/PlanInputsFields";
import { usePlanInputsState } from "../create/usePlanInputsState";
import { useSaveAndRecalculate } from "./useSaveAndRecalculate";

import type { PlanDetail } from "@/features/load-planning/plan-types";
import type { PlanPreviewStarters } from "./usePlanPreview";

const D = UI_LABELS.loadPlan.dialog.editInputs;

/**
 * Đổi đầu vào của kế hoạch (docs 09 §4.2 bước 3, "đổi kiện"): lô, loại xe, chế độ.
 * - Kế hoạch ĐÃ CÓ xe: chưa lưu gì — tính xếp xe cả kế hoạch với lựa chọn mới ra kết quả chưa lưu (XEP-THU,
 *   `preview.previewInputs`); lô, loại xe, chế độ chỉ đổi khi người dùng bấm "Lưu kết quả này". Lỗi hiện trong hộp thoại
 *   (giữ nguyên lựa chọn), thành công thì hộp thoại đóng.
 * - Kế hoạch CHƯA có xe: `PUT …/inputs` thay nguyên cả ba rồi tính xếp xe lại ngay (`useSaveAndRecalculate`); lỗi lưu hiện
 *   trong hộp thoại, lỗi tính báo ở đầu trang (`onNotice`).
 * Danh sách lô tính kiện của chính kế hoạch là còn trống (`loadPlanId`). Gửi `expectedVersion` của bản mới nhất.
 */
export function EditInputsDialog({
  plan,
  onClose,
  onNotice,
  preview,
}: {
  plan: PlanDetail;
  onClose: () => void;
  onNotice: (message: string | null) => void;
  preview: PlanPreviewStarters;
}) {
  const flow = useSaveAndRecalculate({ onDone: onClose, onNotice });
  const current = useLoadPlan(plan.loadPlanId).data ?? plan;
  const viaPreview = current.vehicles.length > 0;
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const running = viaPreview ? previewing : flow.running;
  const error = viaPreview ? previewError : flow.error;
  const setError = viaPreview ? setPreviewError : flow.setError;
  // Loại xe đã ngừng dùng không có ô trong danh sách chọn (chỉ liệt kê loại ACTIVE) nên không đưa vào lựa chọn ban
  // đầu: BE từ chối cả request (409 VEHICLE_TYPE_INACTIVE) nếu còn gửi lại id đó mà người dùng không bỏ chọn được.
  const inactive = plan.vehicleTypes.filter((t) => t.status !== VEHICLE_TYPE_STATUS.ACTIVE);
  const inputs = usePlanInputsState({
    shipmentIds: plan.shipments.map((s) => s.shipmentId),
    vehicleTypeIds: plan.vehicleTypes
      .filter((t) => t.status === VEHICLE_TYPE_STATUS.ACTIVE)
      .map((t) => t.vehicleTypeId),
    selectionMode: plan.selectionMode,
    // Dòng đơn của các kiện đang là hàng chèn (RTM-LPGROUP)
    fillOrderLineIds: [
      ...new Set(plan.packages.flatMap((p) => (p.fill && p.orderLineId ? [p.orderLineId] : []))),
    ],
  });
  const candidates = useLoadPlanCandidates(plan.warehouseId, plan.loadPlanId);
  const types = useActiveVehicleTypes();

  const submit = () => {
    const knownShipments = new Set(candidates.data?.map((c) => c.shipmentId));
    const knownTypes = new Set(types.data?.map((t) => t.vehicleTypeId));
    const vehicleTypeIds = [...inputs.vehicleTypes].filter((id) => knownTypes.has(id));
    const base = { loadPlanId: current.loadPlanId, expectedVersion: current.version };
    const shipmentIds = [...inputs.shipments].filter((id) => knownShipments.has(id));
    const parsed = planInputsSchema.safeParse({
      shipmentIds,
      vehicleTypeIds,
      selectionMode: inputs.mode,
      fillOrderLineIds: fillLinesToSend(
        inputs.mode,
        inputs.fillLines,
        fillLineOptions(candidates.data ?? [], new Set(shipmentIds)),
      ),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? null);
      return;
    }
    if (!viaPreview) {
      void flow.run({ ...base, ...parsed.data });
      return;
    }
    setPreviewError(null);
    setPreviewing(true);
    void preview.previewInputs(parsed.data).then((message) => {
      setPreviewing(false);
      if (message) setPreviewError(message);
      else onClose();
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !running && onClose()}>
      <LayeredDialogContent className="border-border-default bg-bg-surface gap-0 rounded-[var(--r-xl)] border p-0 shadow-[var(--sh-lg)] ring-0 sm:max-w-5xl">
        <FormDialogBody
          title={`${D.title} ${current.code}`}
          submitLabel={
            viaPreview
              ? running
                ? D.calculating
                : D.calculate
              : running
                ? D.confirming
                : D.confirm
          }
          canSubmit
          isPending={running}
          error={error}
          onSubmit={submit}
          onCancel={onClose}
        >
          <DialogScrollArea>
            {inactive.length > 0 && (
              <Alert tone="warning">
                {D.inactiveDropped(inactive.map((t) => t.code).join(", "))}
              </Alert>
            )}
            <PlanInputsFields
              idPrefix="lp-edit"
              warehouseId={current.warehouseId}
              candidates={candidates}
              types={types}
              inputs={inputs}
              // VC-13: kế hoạch giữ ảnh chụp công tắc lúc lập (§1.11), không đọc công tắc hiện tại
              consolidationAllowed={current.consolidationAllowed ?? null}
              vehicleTypeCollapse={{ kind: "others", count: 2 }}
            />
          </DialogScrollArea>
        </FormDialogBody>
      </LayeredDialogContent>
    </Dialog>
  );
}
