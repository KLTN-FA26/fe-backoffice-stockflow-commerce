/**
 * Các bước thay đổi kế hoạch xếp xe (BE PR #161), đều `…:UPDATE`, đều gửi `expectedVersion` và trả `PlanDetail` mới:
 *
 *   POST …/calculation                          {expectedVersion}            DRAFT|PLANNED → PLANNED
 *   POST …/vehicles/{seq}/recalculation         {expectedVersion, addPackageIds?}
 *   POST …/previews                             {expectedVersion, inputs?}   XEP-THU: tính cả kế hoạch, CHƯA lưu → Preview
 *   POST …/vehicles/{seq}/previews              {expectedVersion, addPackageIds?}   XEP-THU: tính lại một xe, chưa lưu → Preview
 *   POST …/previews/{previewId}/acceptance      {expectedVersion = baseVersion}     lưu đúng kết quả đã xem → PlanDetail;
 *        404 LOAD_PLAN_PREVIEW_NOT_FOUND (hết hạn / đã bỏ / đã lưu), 409 LOAD_PLAN_PREVIEW_STALE | OPTIMISTIC_LOCK
 *   DELETE …/previews/{previewId}                                            bỏ kết quả, 204 (cả khi không còn)
 *   POST …/unplaced-acknowledgement             {expectedVersion, note?}     BR-13; LP-4 → 409 ORDER_PARTIAL_SHIPMENT_NOT_ALLOWED
 *   POST …/confirmation                         {expectedVersion}            PLANNED → CONFIRMED
 *   POST …/shipments/{shipmentId}/removal       {expectedVersion}            PLANNED: gỡ một lô, xe bị ảnh hưởng chờ tính lại;
 *        404 LOAD_PLAN_SHIPMENT_NOT_IN_PLAN
 *   POST …/reopening · …/cancellation           {expectedVersion, reason}    BR-14 → 409 LOAD_PLAN_LOADING_STARTED
 *   POST …/controlled-cancellation              {expectedVersion, reasonCode, note}   SCRUM-474: huỷ sau khi đã xếp hàng,
 *        quyền `fulfillment-controlled-cancellations:UPDATE` (quản lý kho); 409 LOAD_PLAN_VEHICLE_DISPATCHED khi đã có xe đi
 *   POST /fulfillment/loads/{loadId}/plan-removal  {reasonCode, note}   SCRUM-474 UNLOAD-DROP: bỏ xe chưa xếp khỏi kế hoạch khi
 *        mọi xe khác đã đi, cùng mã quyền; 409 LOAD_PLAN_OTHER_VEHICLES_NOT_LEFT, LOAD_PLAN_VEHICLE_SHARES_ORDER, INVALID_LOAD_TRANSITION
 *   PUT  …/placements   {expectedVersion, vehicles[{seq, boxes[{ref,xMm,yMm,zMm,wMm,hMm,dMm,orientation}]}], tray[]}
 *        chỉ khi PLANNED, nguyên tử; 422 PLACEMENT_RULE_VIOLATION fieldErrors[{field: ref | "vehicle:<seq>", code: rule}]
 */

import { api } from "@/lib/api/client";

import { loadPlanPath } from "./api";
import { bePlanDetailSchema, bePlanPreviewSchema } from "./plan-schemas";

import type { PlacementsPayload } from "./editor/payload";
import type {
  AcceptPreviewInput,
  ControlledCancelPlanInput,
  DiscardPreviewInput,
  DropVehicleInput,
  PlanDetail,
  PlanPreview,
  PlanStepInput,
  PreviewPlanInput,
  PreviewVehicleInput,
  RecalculateVehicleInput,
  RemoveShipmentInput,
} from "./plan-types";

async function post(path: string, body: Record<string, unknown>): Promise<PlanDetail> {
  const { data } = await api.post<unknown>(path, body);
  return bePlanDetailSchema.parse(data);
}

/** Một bước đổi trạng thái, rẽ nhánh theo `kind`. */
export function runPlanStep(step: PlanStepInput): Promise<PlanDetail> {
  const base = loadPlanPath(step.loadPlanId);
  const { expectedVersion } = step;
  switch (step.kind) {
    case "calculate":
      return post(`${base}/calculation`, { expectedVersion });
    case "acknowledge":
      return post(`${base}/unplaced-acknowledgement`, {
        expectedVersion,
        note: step.note?.trim() || undefined,
      });
    case "confirm":
      return post(`${base}/confirmation`, { expectedVersion });
    case "reopen":
      return post(`${base}/reopening`, { expectedVersion, reason: step.reason.trim() });
    case "cancel":
      return post(`${base}/cancellation`, { expectedVersion, reason: step.reason.trim() });
  }
}

/**
 * Gỡ MỘT lô giao khỏi kế hoạch PLANNED (docs 09 §4.2 bước 9, RTM 09A-158): kiện của lô về khu chờ xuất, chỉ xe từng chở
 * lô đó đổi — xe trống rời kế hoạch, xe còn kiện khác chờ tính lại; kế hoạch vẫn PLANNED.
 */
export function removeShipmentFromPlan(input: RemoveShipmentInput): Promise<PlanDetail> {
  return post(`${loadPlanPath(input.loadPlanId)}/shipments/${input.shipmentId}/removal`, {
    expectedVersion: input.expectedVersion,
  });
}

/**
 * Huỷ có kiểm soát CẢ kế hoạch sau khi đã bắt đầu xếp hàng (SCRUM-474, docs 09 BR-14): kế hoạch CANCELLED ngay, kiện đã quét
 * lên xe bị khoá tới khi quét dỡ xuống. Không phải mở lại.
 */
export function cancelPlanControlled(input: ControlledCancelPlanInput): Promise<PlanDetail> {
  return post(`${loadPlanPath(input.loadPlanId)}/controlled-cancellation`, {
    expectedVersion: input.expectedVersion,
    reasonCode: input.reasonCode,
    note: input.note.trim(),
  });
}

/**
 * Bỏ MỘT xe chưa xếp hàng khỏi kế hoạch đã chốt khi mọi xe còn lại đã rời kho (SCRUM-474 UNLOAD-DROP, docs 09 BR-14/15): chuyến
 * của xe bị huỷ kèm mã lý do + ghi chú, các kiện xếp trên xe chờ kế hoạch mới, kế hoạch hoàn tất. Endpoint theo chuyến của xe.
 */
export async function dropVehicleFromPlan(input: DropVehicleInput): Promise<void> {
  await api.post<unknown>(`/fulfillment/loads/${input.loadId}/plan-removal`, {
    reasonCode: input.reasonCode,
    note: input.note.trim(),
  });
}

/** Tính lại riêng một xe, thêm các kiện lấy từ khay chưa xếp; kiện không vừa quay lại khay. */
export function recalculateVehicle(input: RecalculateVehicleInput): Promise<PlanDetail> {
  return post(`${loadPlanPath(input.loadPlanId)}/vehicles/${input.seq}/recalculation`, {
    expectedVersion: input.expectedVersion,
    addPackageIds: input.addPackageIds?.length ? input.addPackageIds : undefined,
  });
}

/**
 * Tính xếp xe cả kế hoạch mà CHƯA lưu (XEP-THU, BE `POST …/previews`): kế hoạch, số xe, kiện và `version` giữ nguyên tới khi
 * lưu kết quả. `inputs` đổi lô / loại xe / chế độ cùng lúc (kiểm như `PUT …/inputs`).
 */
export async function previewPlan(input: PreviewPlanInput): Promise<PlanPreview> {
  const { inputs } = input;
  const { data } = await api.post<unknown>(`${loadPlanPath(input.loadPlanId)}/previews`, {
    expectedVersion: input.expectedVersion,
    inputs: inputs && {
      shipmentIds: inputs.shipmentIds,
      vehicleTypeIds: inputs.vehicleTypeIds,
      selectionMode: inputs.selectionMode,
      fillOrderLineIds: inputs.fillOrderLineIds,
    },
  });
  return bePlanPreviewSchema.parse(data);
}

/** Tính lại riêng một xe mà chưa lưu (BE `POST …/vehicles/{seq}/previews`); kiện không vừa quay lại khay. */
export async function previewVehicle(input: PreviewVehicleInput): Promise<PlanPreview> {
  const { data } = await api.post<unknown>(
    `${loadPlanPath(input.loadPlanId)}/vehicles/${input.seq}/previews`,
    {
      expectedVersion: input.expectedVersion,
      addPackageIds: input.addPackageIds?.length ? input.addPackageIds : undefined,
    },
  );
  return bePlanPreviewSchema.parse(data);
}

/** "Lưu kết quả này": BE lưu đúng kết quả đã xem, chỉ khi kế hoạch còn đúng `version` lúc tính (`expectedVersion`). */
export function acceptPreview(input: AcceptPreviewInput): Promise<PlanDetail> {
  return post(
    `${loadPlanPath(input.loadPlanId)}/previews/${encodeURIComponent(input.previewId)}/acceptance`,
    { expectedVersion: input.expectedVersion },
  );
}

/** "Bỏ, giữ bản cũ": 204, cả khi kết quả không còn. */
export async function discardPreview(input: DiscardPreviewInput): Promise<void> {
  await api.delete<unknown>(
    `${loadPlanPath(input.loadPlanId)}/previews/${encodeURIComponent(input.previewId)}`,
  );
}

export interface SavePlacementsInput {
  loadPlanId: string;
  payload: PlacementsPayload;
}

/** Chỉnh xếp tay cả kế hoạch, tất cả hoặc không gì (BR-11); trả `PlanDetail` mới (xe để trống đã rời kế hoạch). */
export async function savePlacements(input: SavePlacementsInput): Promise<PlanDetail> {
  const { data } = await api.put<unknown>(
    `${loadPlanPath(input.loadPlanId)}/placements`,
    input.payload,
  );
  return bePlanDetailSchema.parse(data);
}
