"use client";

import { ControlledCancelPlanDialog } from "./ControlledCancelPlanDialog";
import { EditInputsDialog } from "./EditInputsDialog";
import { PlanStepDialog } from "./PlanStepDialog";
import { RemoveShipmentDialog } from "./RemoveShipmentDialog";

import type { PlanDetail } from "@/features/load-planning/plan-types";
import type { PlanDialogKind } from "./PlanActions";
import type { PlanPreviewStarters } from "./usePlanPreview";

/** Hộp thoại đang mở của trang chi tiết (không có = không hiện gì). */
export function PlanDialogs({
  plan,
  dialog,
  onClose,
  onNotice,
  preview,
}: {
  plan: PlanDetail;
  dialog: PlanDialogKind | null;
  onClose: () => void;
  /** Lỗi của bước chạy sau khi hộp thoại đóng (tính lại xe) báo ở đầu trang. */
  onNotice: (message: string | null) => void;
  /** "Đổi loại xe / chế độ" trên kế hoạch đã có xe chỉ tính ra kết quả chưa lưu. */
  preview: PlanPreviewStarters;
}) {
  if (!dialog) return null;
  if (dialog === "editInputs")
    return <EditInputsDialog plan={plan} onClose={onClose} onNotice={onNotice} preview={preview} />;
  if (dialog === "removeShipment") return <RemoveShipmentDialog plan={plan} onClose={onClose} />;
  if (dialog === "cancelControlled")
    return <ControlledCancelPlanDialog plan={plan} onClose={onClose} />;
  return <PlanStepDialog plan={plan} kind={dialog} onClose={onClose} />;
}
