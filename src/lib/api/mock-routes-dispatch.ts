/**
 * Mock routes — chuyến xe, lô giao (module 09), theo hợp đồng BE (`DispatchController`, `ShipmentController`; xem
 * features/shipping/api.ts) và hợp đồng P2 phân xe & tài xế (XR-2: không còn đặt xe, huỷ đặt xe, nhập tài xế, nhập vận đơn,
 * tải lên file vận đơn). Chỉ dùng khi USE_MOCK=true. Trả đúng errorCode BE để FE map lỗi tiếng Việt. Quyền lấy từ phiên mock
 * như BE `@RequiresPermission`: fulfillment-dispatch:UPDATE cho phân xe / in bộ chứng từ / bàn giao, fulfillment-shipments:READ
 * cho lịch sử phân xe, fulfillment-controlled-cancellations:UPDATE cho huỷ có kiểm soát (chuyến cũ),
 * fulfillment-delivery-outcomes:UPDATE + APPROVE cho nhập thay kết quả giao (hợp đồng P5), fulfillment-tracking-milestones:UPDATE
 * cho ghi sự cố vận chuyển,
 * fulfillment-delivery-corrections:UPDATE cho sửa tay kết quả giao, fulfillment-tracking-milestones:UPDATE cho nhập thay mốc hành trình (GT-16).
 */

import {
  FULFILLMENT_CONTROLLED_CANCELLATION_PERMISSIONS,
  FULFILLMENT_DELIVERY_CORRECTION_PERMISSIONS,
  FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS as OUTCOME,
  FULFILLMENT_DISPATCH_PERMISSIONS,
  FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
} from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import { assign, assignmentHistory, assignmentOptions, unassign } from "./mock-dispatch-assignment";
import { holdsOf } from "./mock-dispatch-fleet";
import { recordMilestone } from "./mock-dispatch-milestones";
import { cancelControlled, dropFromPlan, overrideUnload, unload } from "./mock-dispatch-ftl-rules";
import { correctOutcome } from "./mock-dispatch-correction";
import {
  issueVoucher,
  manifestPdf,
  manifestXlsx,
  printPack,
  removeShipments,
  scanPreview,
} from "./mock-dispatch-pack";
import { cartonsView, recordDelivery, recordIncident } from "./mock-dispatch-delivery-record";
import { handover } from "./mock-dispatch-handover";
import { cancelIncident, updateIncidentPackages } from "./mock-dispatch-incidents";
import { scan, unscan } from "./mock-dispatch-rules";
import { registerAddressSuggestionMockRoutes } from "./mock-routes-address-suggestions";
import {
  deliveryFileLink,
  keepOutcomeEvidence,
  registerAttachedFilesMockRoutes,
} from "./mock-routes-dispatch-files";
import { getDispatchState } from "./mock-dispatch-store";
import { hasWrongCheckDigit } from "./mock-dispatch-trip-code";
import {
  loadDetailView,
  loadRowView,
  manifestView,
  shipmentDetailView,
  shipmentRowView,
} from "./mock-dispatch-view";
import { currentActor, routeParam } from "./mock-routes-fulfillment-store";
import { fail, ok } from "./mock-route-utils";
import { setTripHoldSource } from "./mock-trip-holds";
import {
  BE_DEFAULT_PAGE_SIZE,
  BE_MAX_PAGE_SIZE,
  bePage,
  parseJsonBody,
  readInt,
  readParams,
  readString,
} from "./mock-routes-purchase-orders-store";

import type { AxiosRequestConfig } from "axios";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { DispatchState, MockLoad, MockShipment } from "./mock-dispatch-store";
import type { MockResponseShape } from "./mock-route-utils";

const LOADS = "/fulfillment/loads";
const SHIPMENTS = "/fulfillment/shipments";
// Mỗi endpoint một mã quyền (BE `@RequiresPermission`, không còn `@PreAuthorize` theo vai trò)
const DISPATCH_UPDATE = FULFILLMENT_DISPATCH_PERMISSIONS.update;
const FULFILLMENT_SHIPMENT_READ = SHIPMENT_PERMISSIONS.read;

const forbidden = () => fail(403, "FORBIDDEN", "Access denied");
const loadNotFound = (id: string) => fail(404, "LOAD_NOT_FOUND", `Load ${id} not found`);
const shipmentNotFound = () => fail(404, "SHIPMENT_NOT_FOUND", "Shipment not found");
const pageOf = <T>(items: readonly T[], config: AxiosRequestConfig) => {
  const params = readParams(config);
  const size = Math.min(BE_MAX_PAGE_SIZE, readInt(params.size, BE_DEFAULT_PAGE_SIZE));
  return ok(bePage(items, readInt(params.page, 0), size));
};

/** Chạy `apply` với chuyến tìm theo id (404 LOAD_NOT_FOUND) khi người gọi có mã quyền (null = không đòi). */
async function withLoad(
  config: AxiosRequestConfig,
  permission: PermissionCode | null,
  apply: (state: DispatchState, load: MockLoad) => MockResponseShape | Promise<MockResponseShape>,
): Promise<MockResponseShape> {
  if (permission && !(await currentActor()).can(permission)) return forbidden();
  const state = await getDispatchState();
  const load = state.loads.get(routeParam(config, "id"));
  return load ? apply(state, load) : loadNotFound(routeParam(config, "id"));
}

async function withShipment(
  config: AxiosRequestConfig,
  apply: (state: DispatchState, shipment: MockShipment) => MockResponseShape,
): Promise<MockResponseShape> {
  const state = await getDispatchState();
  const shipment = state.shipments.get(routeParam(config, "id"));
  return shipment ? apply(state, shipment) : shipmentNotFound();
}

function registerShipmentRoutes(): void {
  registerMockRoute("GET", SHIPMENTS, async (config) => {
    const params = readParams(config);
    const [warehouse, status, order, search] = ["warehouseId", "status", "orderId", "search"].map(
      (key) => readString(params[key]),
    );
    const state = await getDispatchState();
    const rows = [...state.shipments.values()]
      .filter((s) => !warehouse || s.warehouseId === warehouse)
      .filter((s) => !status || s.status === status)
      .filter((s) => !order || s.orderId === order)
      .filter((s) => !search || s.code.toUpperCase().includes((search ?? "").toUpperCase()))
      .sort((a, b) => Date.parse(b.readyAt) - Date.parse(a.readyAt) || a.code.localeCompare(b.code))
      .map((s) => shipmentRowView(state, s));
    return pageOf(rows, config);
  });

  registerMockRoute("GET", `${SHIPMENTS}/:id`, (config) =>
    withShipment(config, (state, shipment) => ok(shipmentDetailView(state, shipment))),
  );

  // Hợp đồng P5 (GT-16): Quản lý kho nhập thay kết quả giao — UPDATE (+ APPROVE như endpoint cũ); POD được giữ làm biên bản
  registerMockRoute("POST", `${SHIPMENTS}/:id/delivery-outcome`, async (config) => {
    const body = parseJsonBody(config.data);
    const actor = await currentActor();
    if (!actor.can(OUTCOME.update) || !actor.can(OUTCOME.approve)) return forbidden();
    const answer = await withShipment(config, (state, shipment) =>
      recordDelivery(state, shipment, body),
    );
    if (answer.status < 300 && body.result !== "FAILED") {
      await keepOutcomeEvidence(
        routeParam(config, "id"),
        (Array.isArray(body.podUploadIds) ? body.podUploadIds : []).map(String),
        actor.userId,
      );
    }
    return answer;
  });
  registerMockRoute("GET", `${SHIPMENTS}/:id/cartons`, async (config) => {
    if (!(await currentActor()).can(FULFILLMENT_SHIPMENT_READ)) return forbidden();
    return withShipment(config, (_state, shipment) => ok(cartonsView(shipment)));
  });
  registerMockRoute("GET", `${SHIPMENTS}/:id/files/:fileId/download-url`, (config) =>
    Promise.resolve(deliveryFileLink(routeParam(config, "fileId"))),
  );

  // Hợp đồng P6 (docs 09 §4.3 bước 10, §5.1): Quản lý kho sửa kết quả giao — mọi chiều, sửa từng thùng; 1–5 file chứng cứ
  registerMockRoute("POST", `${SHIPMENTS}/:id/delivery-outcome-correction`, async (config) => {
    const body = parseJsonBody(config.data);
    const actor = await currentActor();
    if (!actor.can(FULFILLMENT_DELIVERY_CORRECTION_PERMISSIONS.update)) return forbidden();
    const answer = await withShipment(config, (state, shipment) =>
      correctOutcome(state, shipment, body),
    );
    // Sửa thành đã giao / có ngoại lệ: file lưu làm POD của lô (09 §4.3 bước 10)
    if (answer.status < 300 && body.outcome !== "DELIVERY_FAILED") {
      await keepOutcomeEvidence(
        routeParam(config, "id"),
        (Array.isArray(body.evidenceUploadIds) ? body.evidenceUploadIds : []).map(String),
        actor.userId,
      );
    }
    return answer;
  });
}

/** Hợp đồng P2: ứng viên, phân (lại), bỏ phân, lịch sử phân xe (docs 09 BR-42, BR-49). */
function registerAssignmentRoutes(): void {
  // BR-49: màn Xe / Tài xế đọc chuyến đang giữ xe / tài xế để từ chối Ngưng / chuyển kho (VEHICLE_ON_TRIP / DRIVER_ON_TRIP)
  setTripHoldSource(async () => holdsOf(await getDispatchState()));
  registerMockRoute("GET", `${LOADS}/:id/assignment-options`, (config) =>
    withLoad(config, DISPATCH_UPDATE, (state, load) => assignmentOptions(state, load)),
  );
  registerMockRoute("POST", `${LOADS}/:id/assignment`, (config) =>
    withLoad(config, DISPATCH_UPDATE, (state, load) =>
      assign(state, load, parseJsonBody(config.data)),
    ),
  );
  registerMockRoute("POST", `${LOADS}/:id/unassignment`, (config) =>
    withLoad(config, DISPATCH_UPDATE, (state, load) =>
      unassign(state, load, parseJsonBody(config.data)),
    ),
  );
  registerMockRoute("GET", `${LOADS}/:id/assignments`, (config) =>
    withLoad(config, FULFILLMENT_SHIPMENT_READ, (_state, load) => assignmentHistory(load)),
  );
}

export function registerDispatchMockRoutes(): void {
  registerShipmentRoutes();
  registerAssignmentRoutes();
  registerAttachedFilesMockRoutes();
  // Gợi ý địa chỉ Goong (18 BR-13) cho mọi ô địa chỉ (sổ địa chỉ, báo giá, đổi địa chỉ giao) — giữ theo quyết định chủ dự án 02/12/2026
  registerAddressSuggestionMockRoutes();

  registerMockRoute("GET", LOADS, async (config) => {
    const params = readParams(config);
    const [warehouse, status, search] = ["warehouseId", "status", "search"].map((key) =>
      readString(params[key]),
    );
    // BE: mã chuyến đúng dạng của hệ thống (BR-24) mà sai số kiểm tra → 400 WAYBILL_CHECK_DIGIT_INVALID
    if (hasWrongCheckDigit(search))
      return fail(400, "WAYBILL_CHECK_DIGIT_INVALID", "The check digit of the trip code is wrong");
    const state = await getDispatchState();
    const rows = [...state.loads.values()]
      .filter((l) => !warehouse || l.warehouseId === warehouse)
      .filter((l) => !status || l.status === status)
      .filter(
        (l) =>
          !search ||
          l.code.toUpperCase().includes(search.toUpperCase()) ||
          (l.vehiclePlate ?? "").toUpperCase().includes(search.toUpperCase()) ||
          (l.waybillNo ?? "").toUpperCase().includes(search.toUpperCase()) ||
          // Tìm cả theo mã kế hoạch xếp xe
          l.ftl.loadPlanCode.toUpperCase().includes(search.toUpperCase()),
      )
      .sort((a, b) => b.code.localeCompare(a.code))
      .map((l) => loadRowView(state, l));
    return pageOf(rows, config);
  });

  registerMockRoute("GET", `${LOADS}/:id`, (config) =>
    withLoad(config, null, (state, load) => ok(loadDetailView(state, load))),
  );
  registerMockRoute("GET", `${LOADS}/:id/manifest`, (config) =>
    withLoad(config, null, (state, load) => ok(manifestView(state, load))),
  );
  // SPEC 04/12/2026: biên bản PDF / Excel, phiếu xuất kho, bộ chứng từ bàn giao, Thử quét, gỡ lô khỏi xe
  registerMockRoute("GET", `${LOADS}/:id/manifest.pdf`, (config) =>
    withLoad(config, FULFILLMENT_SHIPMENT_READ, (_state, load) => manifestPdf(load)),
  );
  registerMockRoute("GET", `${LOADS}/:id/manifest.xlsx`, (config) =>
    withLoad(config, FULFILLMENT_SHIPMENT_READ, (_state, load) => manifestXlsx(load)),
  );
  registerMockRoute("GET", `${LOADS}/:id/orders/:oid/issue-voucher`, (config) =>
    withLoad(config, FULFILLMENT_SHIPMENT_READ, (state, load) =>
      issueVoucher(state, load, routeParam(config, "oid")),
    ),
  );
  registerMockRoute("POST", `${LOADS}/:id/document-pack`, (config) =>
    withLoad(config, DISPATCH_UPDATE, (state, load) => printPack(state, load)),
  );
  registerMockRoute("GET", `${LOADS}/:id/scan-preview`, (config) =>
    withLoad(config, FULFILLMENT_SHIPMENT_READ, (state, load) =>
      scanPreview(state, load, readString(readParams(config).code)),
    ),
  );
  registerMockRoute("POST", `${LOADS}/:id/shipment-removals`, (config) =>
    withLoad(
      config,
      DISPATCH_UPDATE,
      (state, load) =>
        removeShipments(state, load, parseJsonBody(config.data)) ?? ok(loadDetailView(state, load)),
    ),
  );
  registerMockRoute("POST", `${LOADS}/:id/scans`, (config) =>
    withLoad(config, DISPATCH_UPDATE, (state, load) =>
      scan(state, load, parseJsonBody(config.data)),
    ),
  );
  registerMockRoute("DELETE", `${LOADS}/:id/scans/:pid`, (config) =>
    withLoad(config, DISPATCH_UPDATE, (state, load) =>
      unscan(state, load, routeParam(config, "pid")),
    ),
  );
  registerMockRoute("POST", `${LOADS}/:id/handover`, (config) =>
    withLoad(config, DISPATCH_UPDATE, (state, load) =>
      handover(state, load, parseJsonBody(config.data)),
    ),
  );
  // Docs 09 §4.5, BR-36 (BE #569): Quản lý kho ghi mốc hành trình bên vận chuyển báo lại — quyền riêng
  registerMockRoute("POST", `${LOADS}/:id/tracking-milestones`, (config) =>
    withLoad(config, FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS.update, (state, load) =>
      recordMilestone(state, load, parseJsonBody(config.data)),
    ),
  );
  // Hợp đồng P5 (BR-53): Quản lý kho ghi sự cố vận chuyển rời — cùng quyền với nhập thay mốc
  registerMockRoute("POST", `${LOADS}/:id/incidents`, (config) =>
    withLoad(config, FULFILLMENT_TRACKING_MILESTONE_PERMISSIONS.update, (state, load) =>
      recordIncident(state, load, parseJsonBody(config.data)),
    ),
  );
  // Hợp đồng P6: huỷ sự cố / sửa thùng của sự cố — quyền như sửa kết quả (delivery-outcomes:UPDATE)
  registerMockRoute("POST", `${LOADS}/:id/incidents/:incidentId/cancellation`, (config) =>
    withLoad(config, OUTCOME.update, (state, load) =>
      cancelIncident(state, load, routeParam(config, "incidentId"), parseJsonBody(config.data)),
    ),
  );
  registerMockRoute("PUT", `${LOADS}/:id/incidents/:incidentId/packages`, (config) =>
    withLoad(config, OUTCOME.update, (state, load) =>
      updateIncidentPackages(
        state,
        load,
        routeParam(config, "incidentId"),
        parseJsonBody(config.data),
      ),
    ),
  );
  registerMockRoute("GET", `${LOADS}/:id/files/:fileId/download-url`, (config) =>
    Promise.resolve(deliveryFileLink(routeParam(config, "fileId"))),
  );
  registerMockRoute("POST", `${LOADS}/:id/unloads`, (config) =>
    withLoad(config, DISPATCH_UPDATE, (state, load) =>
      unload(state, load, parseJsonBody(config.data)),
    ),
  );
  // SCRUM-474 UNLOAD-DESIGN: huỷ có kiểm soát một xe + xác nhận dỡ không quét — quyền riêng của quản lý kho
  registerMockRoute("POST", `${LOADS}/:id/controlled-cancellation`, (config) =>
    withLoad(config, FULFILLMENT_CONTROLLED_CANCELLATION_PERMISSIONS.update, (state, load) =>
      cancelControlled(state, load, parseJsonBody(config.data)),
    ),
  );
  // SCRUM-474 UNLOAD-DROP: bỏ xe chưa xếp khỏi kế hoạch khi mọi xe còn lại đã đi — cùng mã quyền
  registerMockRoute("POST", `${LOADS}/:id/plan-removal`, (config) =>
    withLoad(config, FULFILLMENT_CONTROLLED_CANCELLATION_PERMISSIONS.update, (state, load) =>
      dropFromPlan(state, load, parseJsonBody(config.data)),
    ),
  );
  registerMockRoute("POST", `${LOADS}/:id/unload-overrides`, (config) =>
    withLoad(config, FULFILLMENT_CONTROLLED_CANCELLATION_PERMISSIONS.update, (state, load) =>
      overrideUnload(state, load, parseJsonBody(config.data)),
    ),
  );
}
