/**
 * Mock routes — file vận đơn của chuyến cũ (chỉ đọc, XR-2) và biên bản giao nhận (POD) của lô giao, theo hợp đồng BE (`LoadWaybillController`,
 * `ShipmentPodController`, `LoadWaybillFiles`, `ShipmentPodFiles`; docs 09 §4.4, §4.3 bước 2, BR-28). Chỉ dùng khi
 * USE_MOCK=true. Cùng ba bước tải thẳng lên kho như BE: POST `…/uploads` (slot) → PUT lên "kho" mock → POST `…` `{uploadId}`.
 *
 * - File vận đơn: tải lên cần `fulfillment-dispatch:UPDATE`; chuyến đã huỷ → 409 INVALID_LOAD_TRANSITION.
 * - POD: tải lên cần `fulfillment-delivery-outcomes:UPDATE`; lô chưa DELIVERED → 409 SHIPMENT_STATE_CONFLICT; chỉ PDF / ảnh
 *   (400 VALIDATION_FAILED khi gắn Word / Excel — BE kiểm sau khi nhận file).
 * - Đọc danh sách và lấy link tải: người xem được chuyến / lô (mock không dựng lại quyền READ).
 */

import {
  FULFILLMENT_DELIVERY_CORRECTION_PERMISSIONS,
  FULFILLMENT_DELIVERY_OUTCOME_PERMISSIONS as OUTCOME,
  FULFILLMENT_DISPATCH_PERMISSIONS,
} from "@/constants";
import { SHIPPING_FILE_MAX_BYTES, SHIPPING_FILE_RULES } from "@/constants/shipping-files";

import { registerMockRoute } from "./mock-adapter";
import { getDispatchState } from "./mock-dispatch-store";
import { fail, ok } from "./mock-route-utils";
import { currentActor, routeParam } from "./mock-routes-fulfillment-store";
import { parseJsonBody } from "./mock-routes-purchase-orders-store";
import { loadMockStaffNames, mockStaffName } from "./mock-display-names";

import type { AxiosRequestConfig } from "axios";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { ShippingFileKind } from "@/constants/shipping-files";
import type { MockResponseShape } from "./mock-route-utils";

const LOADS = "/fulfillment/loads";
const SHIPMENTS = "/fulfillment/shipments";

interface MockAttachedFile {
  fileId: string;
  ownerId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedBy: string;
  /** Tên người tải (#286) — tra từ nhân viên mock / tài khoản đang đăng nhập lúc gắn file; không biết → null. */
  uploadedByName: string | null;
  uploadedAt: string;
  blob: Blob | null;
}

interface MockUpload {
  kind: ShippingFileKind;
  ownerId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  received: Blob | null;
  attachedAs: string | null;
}

const files = new Map<string, MockAttachedFile[]>();
const uploads = new Map<string, MockUpload>();
const key = (kind: ShippingFileKind, ownerId: string) => `${kind}:${ownerId}`;

/** Về trạng thái đầu (test). */
export function resetAttachedFilesMockStore(): void {
  files.clear();
  uploads.clear();
}

const forbidden = () => fail(403, "FORBIDDEN", "Access denied");

async function uploaderName(userId: string): Promise<string | null> {
  await loadMockStaffNames();
  return mockStaffName(userId);
}

const view = (file: MockAttachedFile) => ({
  fileId: file.fileId,
  fileName: file.fileName,
  contentType: file.contentType,
  sizeBytes: file.sizeBytes,
  uploadedBy: file.uploadedBy,
  uploadedByName: file.uploadedByName,
  uploadedAt: file.uploadedAt,
});

/** Chủ của file (chuyến / lô) có tồn tại không — 404 như BE `requireLoad` / `requireShipment`. */
async function ownerError(
  kind: ShippingFileKind,
  ownerId: string,
  forUpload: boolean,
): Promise<MockResponseShape | null> {
  const state = await getDispatchState();
  if (kind === "waybill") {
    const load = state.loads.get(ownerId);
    if (!load) return fail(404, "LOAD_NOT_FOUND", "Load not found");
    if (forUpload && load.status === "CANCELLED") {
      return fail(
        409,
        "INVALID_LOAD_TRANSITION",
        "Load is cancelled: its waybill files are history",
      );
    }
    return null;
  }
  const shipment = state.shipments.get(ownerId);
  if (!shipment) return fail(404, "SHIPMENT_NOT_FOUND", "Shipment not found");
  if (forUpload && shipment.status !== "DELIVERED") {
    return fail(
      409,
      "SHIPMENT_STATE_CONFLICT",
      "A proof of delivery is kept with a delivered shipment",
    );
  }
  return null;
}

/** Bước 1 (khai báo file → slot PUT), dùng chung cho file đính kèm và bằng chứng của kết quả giao. */
function declareUpload(
  kind: ShippingFileKind,
  id: string,
  body: Record<string, unknown>,
): MockResponseShape {
  const fileName = typeof body.fileName === "string" ? body.fileName : "";
  const contentType = typeof body.contentType === "string" ? body.contentType : "";
  const sizeBytes = typeof body.sizeBytes === "number" ? body.sizeBytes : 0;
  // `UploadSlotRequest`: @NotBlank fileName ≤ 255, @NotBlank contentType, @Positive sizeBytes, sha256 hex thường 64
  if (!fileName || fileName.length > 255)
    return fail(400, "VALIDATION_FAILED", "fileName is required", [
      { field: "fileName", message: "required" },
    ]);
  if (!contentType || !(sizeBytes > 0) || !/^[0-9a-f]{64}$/.test(String(body.sha256)))
    return fail(400, "VALIDATION_FAILED", "Invalid declaration");
  // `FileCategory.DOCUMENT`: PDF / Word / Excel / JPEG / PNG ≤ 25 MB (cả POD: lọc PDF / ảnh ở bước gắn)
  if (!(SHIPPING_FILE_RULES.waybill.contentTypes as readonly string[]).includes(contentType))
    return fail(415, "UNSUPPORTED_MEDIA_TYPE", "This file type is not accepted");
  if (sizeBytes > SHIPPING_FILE_MAX_BYTES)
    return fail(413, "PAYLOAD_TOO_LARGE", "The uploaded file is too large");
  const uploadId = crypto.randomUUID();
  uploads.set(uploadId, {
    kind,
    ownerId: id,
    fileName,
    contentType,
    sizeBytes,
    received: null,
    attachedAs: null,
  });
  return ok(
    {
      uploadId,
      method: "PUT",
      url: `/__mock-storage/shipping/${uploadId}`,
      headers: { "Content-Type": contentType },
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    },
    201,
  );
}

const uploadPermission = (kind: ShippingFileKind) =>
  kind === "waybill" ? FULFILLMENT_DISPATCH_PERMISSIONS.update : OUTCOME.update;

/** Danh sách + link tải; file vận đơn của chuyến cũ chỉ còn đọc (hợp đồng P2 bỏ `POST /loads/{id}/waybill-files*`). */
function registerKind(kind: ShippingFileKind, base: string): void {
  const ownerOf = (config: AxiosRequestConfig) => routeParam(config, "id");

  registerMockRoute("GET", base, async (config) => {
    const id = ownerOf(config);
    return (await ownerError(kind, id, false)) ?? ok((files.get(key(kind, id)) ?? []).map(view));
  });
  registerDownload(kind, base);
  if (kind === "pod") registerUpload(kind, base);
}

function registerUpload(kind: ShippingFileKind, base: string): void {
  const ownerOf = (config: AxiosRequestConfig) => routeParam(config, "id");

  // Bước 1: khai báo file → slot PUT
  registerMockRoute("POST", `${base}/uploads`, async (config) => {
    if (!(await currentActor()).can(uploadPermission(kind))) return forbidden();
    const id = ownerOf(config);
    const refused = await ownerError(kind, id, true);
    if (refused) return refused;
    return declareUpload(kind, id, parseJsonBody(config.data));
  });

  // Bước 3: gắn file đã tải lên kho; cùng uploadId gửi lại trả cùng file
  registerMockRoute("POST", base, async (config) => {
    const actor = await currentActor();
    if (!actor.can(uploadPermission(kind))) return forbidden();
    const id = ownerOf(config);
    const uploadId = String(parseJsonBody(config.data).uploadId ?? "");
    const upload = uploads.get(uploadId);
    if (upload?.attachedAs && upload.kind === kind && upload.ownerId === id) {
      const same = (files.get(key(kind, id)) ?? []).find((f) => f.fileId === upload.attachedAs);
      if (same) return ok(view(same), 201);
    }
    const refused = await ownerError(kind, id, true);
    if (refused) return refused;
    if (!upload || upload.kind !== kind || upload.ownerId !== id || !upload.received)
      return fail(400, "VALIDATION_FAILED", "The stored file is not the declared one");
    // `ShipmentPodFiles`: POD là PDF hoặc ảnh (loại Word / Excel của danh mục tài liệu bị từ chối)
    if (!(SHIPPING_FILE_RULES[kind].contentTypes as readonly string[]).includes(upload.contentType))
      return fail(400, "VALIDATION_FAILED", "A proof of delivery is a PDF or an image");
    const file: MockAttachedFile = {
      fileId: crypto.randomUUID(),
      ownerId: id,
      fileName: upload.fileName,
      contentType: upload.contentType,
      sizeBytes: upload.sizeBytes,
      uploadedBy: actor.userId,
      uploadedByName: await uploaderName(actor.userId),
      uploadedAt: new Date().toISOString(),
      blob: upload.received,
    };
    files.set(key(kind, id), [...(files.get(key(kind, id)) ?? []), file]);
    upload.attachedAs = file.fileId;
    return ok(view(file), 201);
  });
}

function registerDownload(kind: ShippingFileKind, base: string): void {
  const ownerOf = (config: AxiosRequestConfig) => routeParam(config, "id");
  registerMockRoute("GET", `${base}/:fileId/download-url`, async (config) => {
    const id = ownerOf(config);
    const missing = await ownerError(kind, id, false);
    if (missing) return missing;
    const file = (files.get(key(kind, id)) ?? []).find(
      (f) => f.fileId === routeParam(config, "fileId"),
    );
    if (!file) return fail(404, "NOT_FOUND", "No such file");
    const url =
      file.blob && typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(file.blob)
        : `/__mock-storage/shipping/download/${file.fileId}`;
    return ok({ url, expiresAt: new Date(Date.now() + 10 * 60_000).toISOString() });
  });
}

/**
 * Hợp đồng P5: file đã tải xong (đã PUT) cho đúng lô — `null` nếu id lạ / chưa nhận byte / của lô khác. Mock không kiểm `kind`.
 */
export function receivedDeliveryUpload(shipmentId: string, id: string) {
  const upload = uploads.get(id);
  if (!upload?.received || upload.ownerId !== shipmentId) return null;
  return { fileId: id, fileName: upload.fileName, contentType: upload.contentType };
}

/** Link tải của file kết quả giao / sự cố (`…/files/{fileId}/download-url`) — mock: id là `uploadId`. */
export function deliveryFileLink(fileId: string): MockResponseShape {
  const upload = uploads.get(fileId);
  if (!upload?.received) return fail(404, "NOT_FOUND", "No such file");
  const url =
    typeof URL.createObjectURL === "function"
      ? URL.createObjectURL(upload.received)
      : `/__mock-storage/shipping/download/${fileId}`;
  return ok({ url, expiresAt: new Date(Date.now() + 10 * 60_000).toISOString() });
}

const EVIDENCE_MAX = 5;
const EVIDENCE_STATUSES = new Set(["HANDED_OVER", "DELIVERY_FAILED", "DELIVERED"]);

/**
 * Bằng chứng của kết quả giao (✅ chốt lại 04/12/2026; BE `DeliveryOutcomeEvidence`): 1–5 `uploadId` đã tải lên kho cho
 * đúng lô, PDF / ảnh. Trả lỗi 400 như BE, hoặc `null` nếu hợp lệ. Gọi TRƯỚC khi đổi trạng thái lô.
 */
export function outcomeEvidenceError(shipmentId: string, ids: unknown): MockResponseShape | null {
  const list = Array.isArray(ids) ? ids.map(String) : [];
  const invalid = (message: string) =>
    fail(400, "VALIDATION_FAILED", message, [{ field: "evidenceUploadIds", message }]);
  if (list.length === 0) return invalid("at least one PDF or image proving the outcome");
  if (list.length > EVIDENCE_MAX || new Set(list).size !== list.length)
    return invalid("1-5 distinct files");
  const bad = list.some((id) => {
    const upload = uploads.get(id);
    return (
      !upload?.received ||
      upload.ownerId !== shipmentId ||
      !(SHIPPING_FILE_RULES.pod.contentTypes as readonly string[]).includes(upload.contentType)
    );
  });
  return bad ? invalid("a PDF or an image uploaded for this shipment") : null;
}

/** Giữ các file bằng chứng đã kiểm làm biên bản giao nhận của lô (mock không tách file của lần sửa sang giao thất bại). */
export async function keepOutcomeEvidence(shipmentId: string, ids: string[], userId: string) {
  const name = await uploaderName(userId);
  for (const id of ids) {
    const upload = uploads.get(id);
    if (!upload?.received) continue;
    const file: MockAttachedFile = {
      fileId: crypto.randomUUID(),
      ownerId: shipmentId,
      fileName: upload.fileName,
      contentType: upload.contentType,
      sizeBytes: upload.sizeBytes,
      uploadedBy: userId,
      uploadedByName: name,
      uploadedAt: new Date().toISOString(),
      blob: upload.received,
    };
    files.set(key("pod", shipmentId), [...(files.get(key("pod", shipmentId)) ?? []), file]);
    upload.attachedAs = file.fileId;
  }
}

function registerOutcomeEvidence(path: string, permission: PermissionCode): void {
  registerMockRoute("POST", `${SHIPMENTS}/:id/${path}/uploads`, async (config) => {
    if (!(await currentActor()).can(permission)) return forbidden();
    const id = routeParam(config, "id");
    const shipment = (await getDispatchState()).shipments.get(id);
    if (!shipment) return fail(404, "SHIPMENT_NOT_FOUND", "Shipment not found");
    if (!EVIDENCE_STATUSES.has(shipment.status))
      return fail(409, "SHIPMENT_STATE_CONFLICT", "Evidence is uploaded once it left");
    return declareUpload("pod", id, parseJsonBody(config.data));
  });
}

/** Mock dùng tên đường dẫn riêng (`/__mock-storage/shipping/`) để không đụng "kho" của tệp bằng chứng dời cửa sổ giao. */
export function registerAttachedFilesMockRoutes(): void {
  registerKind("waybill", `${LOADS}/:id/waybill-files`);
  registerKind("pod", `${SHIPMENTS}/:id/pod-files`);
  registerOutcomeEvidence("delivery-outcome", OUTCOME.update);
  registerOutcomeEvidence(
    "delivery-outcome-correction",
    FULFILLMENT_DELIVERY_CORRECTION_PERMISSIONS.update,
  );
  // Lịch sử sửa kết quả kèm file: mock không lưu lần sửa riêng
  registerMockRoute("GET", `${SHIPMENTS}/:id/delivery-outcome-corrections`, () => ok([]));
  // Kho đối tượng: nhận byte đúng khai báo (URL ký sẵn, không xác thực)
  registerMockRoute("PUT", "/__mock-storage/shipping/:uploadId", async (config) => {
    const upload = uploads.get(routeParam(config, "uploadId"));
    if (!upload) return fail(403, "SIGNATURE_MISMATCH", "Request signature does not match");
    const data: unknown = config.data;
    upload.received = data instanceof Blob ? data : new Blob([]);
    return { status: 200, data: null, headers: {} };
  });
}
