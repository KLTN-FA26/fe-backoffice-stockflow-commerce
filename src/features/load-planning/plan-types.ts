/** Kiểu của kế hoạch xếp xe — suy ra từ zod (`plan-schemas.ts`, `reconciliation-schemas.ts`), không khai báo tay. */

import type { z } from "zod";

import type { LoadPlanSelectionMode, UnloadReasonCode } from "@/constants";
import type { beCandidateShipmentSchema, beVehicleTypeOptionSchema } from "./plan-choice-schemas";
import type {
  beParcelSchema,
  bePlanDetailSchema,
  bePlanPendingUnloadSchema,
  bePlanPreviewSchema,
  bePlanRowSchema,
  beVehicleSummarySchema,
} from "./plan-schemas";
import type { beReconciliationSchema } from "./reconciliation-schemas";

export type PlanParcel = z.infer<typeof beParcelSchema>;
export type CandidateShipment = z.infer<typeof beCandidateShipmentSchema>;
export type PlanRow = z.infer<typeof bePlanRowSchema>;
export type PlanDetail = z.infer<typeof bePlanDetailSchema>;
export type PlanPendingUnload = z.infer<typeof bePlanPendingUnloadSchema>;
export type PlanPreview = z.infer<typeof bePlanPreviewSchema>;
export type PlanVehicle = z.infer<typeof beVehicleSummarySchema>;
export type VehicleTypeOption = z.infer<typeof beVehicleTypeOptionSchema>;
export type Reconciliation = z.infer<typeof beReconciliationSchema>;
export type EstimateComparison = NonNullable<Reconciliation["vsEstimate"]>;

/** Đầu vào của kế hoạch: lô (nguyên lô), loại xe, chế độ — cùng dạng khi tạo và khi đổi. */
export interface PlanInputs {
  shipmentIds: string[];
  vehicleTypeIds: string[];
  selectionMode: LoadPlanSelectionMode;
  /** Dòng đơn tick là hàng chèn — chỉ với `PRIORITY_FILL` (RTM-LPGROUP); vắng = BE giữ lựa chọn cũ. */
  fillOrderLineIds?: string[];
}

export interface CreatePlanInput extends PlanInputs {
  /** Sinh ở client để gửi lại không tạo kế hoạch thứ hai (BE idempotent theo `requestId`). */
  requestId: string;
  warehouseId: string;
  note?: string;
}

/** Mọi thay đổi gửi kèm `version` đã đọc (BE `expectedVersion`; 409 OPTIMISTIC_LOCK nếu đã đổi). */
export interface VersionedInput {
  loadPlanId: string;
  expectedVersion: number;
}

export interface SetInputsInput extends VersionedInput, PlanInputs {}

export interface ReasonInput extends VersionedInput {
  reason: string;
}

export interface RecalculateVehicleInput extends VersionedInput {
  seq: number;
  /** Kiện lấy từ khay chưa xếp (kiện của bộ kéo theo cả bộ). */
  addPackageIds?: string[];
}

/** Tính xếp xe cả kế hoạch mà chưa lưu (XEP-THU); `inputs` đổi lô / loại xe / chế độ cùng lúc, chỉ lưu khi bấm lưu kết quả. */
export interface PreviewPlanInput extends VersionedInput {
  inputs?: PlanInputs;
}

/** Tính lại riêng một xe mà chưa lưu (XEP-THU), tuỳ chọn thêm kiện từ khay. */
export type PreviewVehicleInput = RecalculateVehicleInput;

/** Lưu đúng kết quả đã xem; `expectedVersion` = `baseVersion` của bản đó. */
export interface AcceptPreviewInput extends VersionedInput {
  previewId: string;
  /** Không gửi BE: chọn câu thông báo (cả kế hoạch / một xe). */
  kind: PlanPreview["kind"];
}

export interface DiscardPreviewInput {
  loadPlanId: string;
  previewId: string;
}

/** Gỡ MỘT lô giao khỏi kế hoạch PLANNED (docs 09 §4.2 bước 9). */
export interface RemoveShipmentInput extends VersionedInput {
  shipmentId: string;
}

/** Huỷ có kiểm soát cả kế hoạch sau khi đã bắt đầu xếp hàng (SCRUM-474): mã lý do + ghi chú. */
export interface ControlledCancelPlanInput extends VersionedInput {
  reasonCode: UnloadReasonCode;
  note: string;
}

/** Bỏ một xe chưa xếp khỏi kế hoạch (SCRUM-474 UNLOAD-DROP): chuyến của xe + mã lý do + ghi chú. */
export interface DropVehicleInput {
  loadId: string;
  reasonCode: UnloadReasonCode;
  note: string;
}

/** Bước đổi trạng thái kế hoạch: một mutation chung, rẽ nhánh theo `kind`. */
export type PlanStepInput =
  | ({ kind: "calculate" } & VersionedInput)
  | ({ kind: "acknowledge" } & VersionedInput & { note?: string })
  | ({ kind: "confirm" } & VersionedInput)
  | ({ kind: "reopen" } & ReasonInput)
  | ({ kind: "cancel" } & ReasonInput);

export type PlanStepKind = PlanStepInput["kind"];
