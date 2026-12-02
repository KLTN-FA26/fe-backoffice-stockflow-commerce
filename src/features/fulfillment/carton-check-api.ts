/**
 * Trạm kiểm thùng & dán nhãn giao hàng — API layer, khớp BE `CartonCheckController` + `POST /tasks/{id}/packing-completion`
 * (4C-6, docs 08). Base URL của env đã gồm `/api/v1` → path không ghi `v1`.
 *
 * Quét LPN, dán nhãn, in lại, loại thùng đều gửi lại được mà không ghi hai lần (BE trả 200, không đổi gì); in lại gửi
 * `fromVersion`, hoàn tất gửi `requestId`. Parse zod một lần tại biên.
 */

import {
  UI_LABELS,
  CARTON_STATUS,
  PACK_API_STATUSES,
  PACK_STATUS_BY_API,
  PAGE_SIZE,
} from "@/constants";
import { api } from "@/lib/api/client";
import { getFile } from "@/lib/api/file-download";
import { idempotencyRequestConfig } from "@/lib/api/idempotency";

import { toFulfillmentTask } from "./api";
import { beCartonCheckQueuePageSchema, beCartonCheckSessionSchema } from "./carton-check-schemas";
import { beFulfillmentTaskSchema } from "./schemas";

import type { CartonApiStatus, PackApiStatus } from "@/constants";
import type { PaginatedResponse } from "@/lib/api/query-factory";
import type {
  Carton,
  CartonCheckQueueParams,
  CartonCheckQueueRow,
  CartonCheckSession,
  CartonCheckSessionDto,
  CartonLabelScanInput,
  CartonRemovalInput,
  CartonReprintInput,
  CartonScanInput,
  CartonSelectionInput,
  CompleteCartonCheckInput,
  SessionStatus,
  ShippingLabelsPdf,
} from "./carton-check-types";
import type { FulfillmentTask } from "./types";

const FULFILLMENT_PATH = "/fulfillment";
const QUEUE_PATH = `${FULFILLMENT_PATH}/packing-queue`;
const DEFAULT_LABELS_FILE = "shipping-labels.pdf";
const FILE_NAME = /filename="?([^";]+)"?/i;

const taskPath = (taskId: string) => `${FULFILLMENT_PATH}/tasks/${encodeURIComponent(taskId)}`;
const cartonPath = (taskId: string, lpn: string) =>
  `${taskPath(taskId)}/cartons/${encodeURIComponent(lpn)}`;

/** `PackStatus` BE → tên hiển thị; giá trị lạ (schema đã đổi thành UNKNOWN) → "Unknown". */
export function displaySessionStatus(status: string): SessionStatus {
  const known = PACK_API_STATUSES.find(
    (candidate): candidate is PackApiStatus => candidate === status,
  );
  return known ? PACK_STATUS_BY_API[known] : "Unknown";
}

function displayCartonStatus(status: string): Carton["status"] {
  const known = (Object.keys(CARTON_STATUS) as CartonApiStatus[]).find(
    (candidate) => candidate === status,
  );
  return known ? CARTON_STATUS[known] : "Unknown";
}

export function toCartonCheckSession(dto: CartonCheckSessionDto): CartonCheckSession {
  return {
    ...dto,
    status: displaySessionStatus(dto.status),
    cartons: dto.cartons.map((carton) => ({
      ...carton,
      status: displayCartonStatus(carton.status),
    })),
  };
}

const parseSession = (data: unknown): CartonCheckSession =>
  toCartonCheckSession(beCartonCheckSessionSchema.parse(data));

/* ── Hàng chờ ────────────────────────────────────────────────────────── */

/**
 * Đơn đã lấy hàng xong, thùng ở khu xuất hàng, cũ nhất trước (docs 08 §4.1 bước 1); chỉ các kho người gọi được xem.
 * Bỏ trống `status` = đang chờ (PENDING, IN_PROGRESS); trạng thái lạ → 400 `UNSUPPORTED_PARAMETER`.
 */
export async function listCartonCheckQueue(
  params: CartonCheckQueueParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<CartonCheckQueueRow>> {
  const { data } = await api.get<unknown>(QUEUE_PATH, {
    params: {
      page: Math.max(0, params.page ?? 0),
      size: params.size ?? PAGE_SIZE.md,
      warehouseId: params.warehouseId || undefined,
      status: params.status || undefined,
    },
    signal,
  });
  const page = beCartonCheckQueuePageSchema.parse(data);
  return {
    ...page,
    items: page.items.map((row) => ({ ...row, status: displaySessionStatus(row.status) })),
  };
}

/* ── Phiên kiểm thùng ────────────────────────────────────────────────── */

/** Đọc phiên — đọc được cả trước khi bắt đầu (thùng chưa nhận hiện `To Check`, chưa có `packageId`). */
export async function getCartonCheckSession(
  taskId: string,
  signal?: AbortSignal,
): Promise<CartonCheckSession> {
  const { data } = await api.get<unknown>(`${taskPath(taskId)}/packing-session`, { signal });
  return parseSession(data);
}

/**
 * Nhân viên kho bắt đầu kiểm thùng (docs 08 §4.1 bước 2): PENDING → IN_PROGRESS, ghi người bắt đầu. Gọi lại bởi chính
 * người đó thì trả nguyên phiên; người khác → 409 `PACKING_TAKEN` (quản lý kho không bị chặn); 409 `PACKING_NOT_READY`
 * khi thùng chưa về khu xuất hàng (task còn STAGED).
 */
export async function startCartonCheck(taskId: string): Promise<CartonCheckSession> {
  const { data } = await api.post<unknown>(`${taskPath(taskId)}/packing-start`);
  return parseSession(data);
}

/**
 * Quản lý kho giao phiên đang làm cho nhân viên kho khác (docs 08 BR-12): người nhận thành người bắt đầu mới. 400
 * `VALIDATION_FAILED` (assignedUserId) nếu người đó không nhận được; 409 `PACK_STATE_CONFLICT` khi phiên không còn
 * In Progress hoặc người đó đã giữ phiên.
 */
export async function handOverCartonCheck({
  taskId,
  assignedUserId,
}: {
  taskId: string;
  assignedUserId: string;
}): Promise<CartonCheckSession> {
  const { data } = await api.put<unknown>(`${taskPath(taskId)}/packing-assignment`, {
    assignedUserId,
  });
  return parseSession(data);
}

/**
 * Một LPN được quét (docs 08 §4.2 bước 3): thùng To Check → Checked; quét lại thùng đã kiểm → 200, không đổi gì;
 * LPN không thuộc task → 409 `CARTON_NOT_IN_TASK`.
 */
export async function checkCarton({ taskId, lpn }: CartonScanInput): Promise<CartonCheckSession> {
  const { data } = await api.post<unknown>(`${taskPath(taskId)}/carton-checks`, { lpn });
  return parseSession(data);
}

/**
 * PHÁT nhãn (SPEC 02/12 §3, mục 6): thùng chưa có nhãn nhận nhãn v1 theo quy cách thùng của SKU; KHÔNG đổi trạng thái
 * thùng (thùng thành Đã kiểm khi quét nhãn ở `scanCartonLabel`). Không gửi `lpns` = mọi thùng chưa có nhãn; lần phát đầu
 * khoá đơn (BR-04). 409 `PACK_ORDER_ON_HOLD` (đơn treo), 422 `CARTON_SPEC_UNMEASURED` (BR-07, cả loạt không phát được).
 * Gọi lại → 200, không đổi gì. Sau đó in nhãn bằng `printShippingLabels`. Anh chốt 02/12: app gọi hàm này ngay sau
 * `packing-start` (in nhãn khi bắt đầu phiên), và không có cảnh báo khoá đơn riêng cho lần in đó.
 */
export async function labelCartons({
  taskId,
  lpns,
}: CartonSelectionInput): Promise<CartonCheckSession> {
  const { data } = await api.post<unknown>(
    `${taskPath(taskId)}/carton-labels`,
    lpns && lpns.length > 0 ? { lpns: [...lpns] } : undefined,
  );
  return parseSession(data);
}

/**
 * Kiểm thùng một bước, ô dưới (SPEC 02/12 §1.1, §3): ghép LPN vừa quét với mã trên nhãn vận chuyển. Đạt → thùng thành
 * Đã kiểm (`LABELED` + `labelVerified`). Lỗi nghiệp vụ theo SPEC §1.2 (`LPN_SCANNED_AS_LABEL`, `LABEL_VOIDED`,
 * `LABEL_NOT_FOR_CARTON`, …). Quét lại thùng đã kiểm với cùng nhãn → 200, không đổi gì.
 * Nhãn phải là nhãn của ĐÚNG thùng vừa quét, bản mới nhất (anh chốt 02/12): nhãn thùng khác → `LABEL_NOT_FOR_CARTON`,
 * không đổi chỗ. Mã thiếu `-V<n>` được coi là bản mới nhất.
 */
export async function scanCartonLabel({
  taskId,
  lpn,
  labelCode,
  idempotencyKey,
}: CartonLabelScanInput): Promise<CartonCheckSession> {
  const { data } = await api.post<unknown>(
    `${taskPath(taskId)}/carton-label-scans`,
    { lpn, labelCode },
    idempotencyRequestConfig(idempotencyKey),
  );
  return parseSession(data);
}

/**
 * Nhãn rách / mất in lại (docs 08 BR-08): phiên bản nhãn +1, nhãn cũ vô hiệu, thùng phải quét lại cặp LPN + nhãn mới
 * (SPEC 02/12 §1.3). Chỉ người bắt đầu phiên hoặc quản lý kho, kể cả khi phiên đã Completed. `fromVersion` = phiên bản
 * đang dán: gửi lại sau khi thùng đã qua phiên bản đó → 200, không đổi gì. `reason` tuỳ chọn (ghi lịch sử in).
 */
export async function reprintCartonLabel({
  taskId,
  lpn,
  fromVersion,
  reason,
}: CartonReprintInput): Promise<CartonCheckSession> {
  const { data } = await api.post<unknown>(`${cartonPath(taskId, lpn)}/label-reprint`, undefined, {
    params: { fromVersion, reason },
  });
  return parseSession(data);
}

/**
 * Loại thùng hư hỏng khỏi đơn (docs 08 §4.2 bước 4): Removed, vào hàng chờ cất lại để cất nguyên thùng vào khu
 * QUARANTINE. Gửi lại → 200; thùng đã vào shipment → 409 `PACKAGE_SHIPPED`.
 */
export async function removeCarton({
  taskId,
  lpn,
  note,
}: CartonRemovalInput): Promise<CartonCheckSession> {
  const { data } = await api.post<unknown>(
    `${cartonPath(taskId, lpn)}/removal`,
    note ? { note } : undefined,
  );
  return parseSession(data);
}

/**
 * Nhãn giao hàng dạng PDF, mỗi thùng một trang 100 × 150 mm (docs 08 §4.3 bước 6): các thùng được chọn, hoặc (không gửi
 * `lpns`) mọi thùng đã có nhãn, chưa loại, chưa vào shipment. Không đổi gì ở BE. Thành công trả PDF (Blob); lỗi vẫn là
 * JSON envelope — `lib/api/client` đọc body Blob ra trước khi map `ApiError` (409 `LABEL_NOT_PRINTED` cho thùng chưa
 * có nhãn).
 */
export async function printShippingLabels({
  taskId,
  lpns,
}: CartonSelectionInput): Promise<ShippingLabelsPdf> {
  const response = await api.post<Blob>(
    `${taskPath(taskId)}/shipping-labels`,
    lpns && lpns.length > 0 ? { lpns: [...lpns] } : undefined,
    { responseType: "blob", headers: { Accept: "application/pdf, application/json" } },
  );
  const disposition: unknown = response.headers["content-disposition"];
  const fileName = typeof disposition === "string" ? FILE_NAME.exec(disposition)?.[1] : undefined;
  return { blob: response.data, fileName: fileName ?? DEFAULT_LABELS_FILE };
}

/**
 * Bản in CẢ PHIÊN kiểu phiếu lấy hàng (anh chốt 02/12; mỗi dòng: LPN bên trái | mã nhãn vận chuyển bên phải, QR + Code
 * 128). Đường dẫn `GET /fulfillment/tasks/{taskId}/packing-sheet` đã khớp BE PR #573 (`CartonCheckController#labelSheet`,
 * 409 `LABEL_NOT_PRINTED` khi chưa thùng nào có nhãn).
 */
const PACKING_SHEET_SEGMENT = "packing-sheet";

export function getPackingSheet(taskId: string): Promise<ShippingLabelsPdf> {
  return getFile(
    `${taskPath(taskId)}/${PACKING_SHEET_SEGMENT}`,
    UI_LABELS.cartonCheck.sheet.fallbackFile,
  );
}

/* ── Hoàn tất ────────────────────────────────────────────────────────── */

/**
 * Các thùng đã dán nhãn chưa vào shipment thành MỘT shipment READY_TO_DISPATCH (`shipmentId` trong câu trả lời). Thứ tự
 * kiểm của BE (docs 08 §4.4 bước 8): mọi thùng Labeled hoặc Removed (409 `PACKING_INCOMPLETE`), có ít nhất một thùng
 * Labeled (409 `PACK_NOTHING_TO_SHIP`), thiếu thùng thì phải `partial` + `note` và đơn phải được Sale cho phép (409
 * `PACK_PARTIAL_NOT_ALLOWED`). Còn đợt BEFORE_DELIVERY chưa thu → vẫn HTTP 200, kèm `paymentDue` (cảnh báo, bước 9).
 */
export async function completeCartonCheck({
  taskId,
  requestId,
  partial,
  note,
}: CompleteCartonCheckInput): Promise<FulfillmentTask> {
  const { data } = await api.post<unknown>(`${taskPath(taskId)}/packing-completion`, {
    requestId,
    partial,
    note: partial ? note : undefined,
  });
  return toFulfillmentTask(beFulfillmentTaskSchema.parse(data));
}
