/**
 * Cất hàng — API layer, khớp BE `PutawayController` (docs 05). Parse tại biên; xác nhận cất gửi `Idempotency-Key`
 * (`lib/api/idempotency`).
 */

import { BIN_PACKING_API, PUTAWAY_API, PUTAWAY_LIMITS } from "@/constants";
import { api } from "@/lib/api/client";
import { fileNameFromDisposition } from "@/lib/api/file-download";
import { idempotencyRequestConfig } from "@/lib/api/idempotency";
import { beBinPackingSchema } from "@/lib/domain/bin-packing";

import { bePutawayTaskPageSchema, bePutawayTaskSchema } from "./schemas";

import type { BinPacking } from "@/lib/domain/bin-packing";
import type { ConfirmPutawayInput, PutawayTask, PutawayTaskPage } from "./types";

/** Tên file khi BE không gửi `Content-Disposition`. */
const LPN_LIST_FILE = "phieu-cat-hang.pdf";

/**
 * Phiếu cất hàng — BE `POST /inventory/stock-packages/lpn-list` (`StockPackageListController`), quyền
 * `inventory-stock-packages:CREATE` (Backend phải re-check). Gửi `lpns` (không gửi kèm `location` — cả hai → 400).
 * Thành công trả PDF; lỗi là JSON envelope (`lib/api/client` đọc body Blob trước khi map `ApiError`): 403 ngoài kho,
 * 404 LPN lạ, 409 thùng đã đóng, 422 quá 500 thùng.
 */
export async function printLpnList(
  lpns: readonly string[],
): Promise<{ blob: Blob; fileName: string }> {
  const response = await api.post<Blob>(
    PUTAWAY_API.lpnList,
    { lpns: [...lpns] },
    { responseType: "blob", headers: { Accept: "application/pdf, application/json" } },
  );
  const disposition: unknown = response.headers["content-disposition"];
  const fileName = typeof disposition === "string" ? fileNameFromDisposition(disposition) : null;
  return { blob: response.data, fileName: fileName ?? LPN_LIST_FILE };
}

export interface ListPutawayParams {
  [key: string]: unknown;
  /** Theo kho: chỉ nhiệm vụ PENDING / IN_PROGRESS có thùng đang ở kho đó. */
  warehouseId?: string;
  /** Theo phiếu nhập: mọi nhiệm vụ của phiếu, kể cả đã cất. BE ưu tiên khi gửi cả hai. */
  receiptId?: string;
}

/**
 * Danh sách nhiệm vụ (docs 05 §4.2). BE bắt buộc một trong hai `warehouseId` / `receiptId` (400 VALIDATION_FAILED),
 * không có tìm kiếm / sắp xếp — màn lấy một trang 200 dòng (Pages.MAX_PAGE_SIZE) rồi lọc ở client.
 */
export async function listPutawayTasks(
  { warehouseId, receiptId }: ListPutawayParams,
  signal?: AbortSignal,
): Promise<PutawayTaskPage> {
  const { data } = await api.get<unknown>(PUTAWAY_API.tasks, {
    params: {
      page: 0,
      size: PUTAWAY_LIMITS.pageSize,
      ...(receiptId ? { receiptId } : warehouseId ? { warehouseId } : {}),
    },
    signal,
  });
  return bePutawayTaskPageSchema.parse(data);
}

/** Một nhiệm vụ kèm tối đa 10 bin gợi ý tính lúc xem (docs 05 §4.3) — không lưu, mỗi lần mở là tính lại. */
export async function getPutawayTask(id: string, signal?: AbortSignal): Promise<PutawayTask> {
  const { data } = await api.get<unknown>(PUTAWAY_API.task(id), { signal });
  return bePutawayTaskSchema.parse(data);
}

/**
 * Cất nguyên thùng vào bin quét được (docs 05 §4.4): BE kiểm lại luật cứng trên bin đó dưới hàng đợi theo bin (BR-09),
 * ghi tồn khả dụng + sổ kho (BR-10, BR-12), nhiệm vụ thành DONE và đóng phiếu nhập khi thùng cuối được cất.
 */
export async function confirmPutaway({
  taskId,
  values,
  idempotencyKey,
}: ConfirmPutawayInput): Promise<PutawayTask> {
  const { data } = await api.post<unknown>(
    PUTAWAY_API.confirmation(taskId),
    { lpn: values.lpn, locationCode: values.locationCode },
    idempotencyRequestConfig(idempotencyKey),
  );
  return bePutawayTaskSchema.parse(data);
}

/**
 * Xếp thử một ô kệ với thùng của nhiệm vụ (owner 2026-12-04; docs 05 BR-03): BE dùng đúng dữ liệu đã xếp hạng gợi ý nên
 * hình và kết luận không lệch nhau. Mọi BIN của kho nhiệm vụ, gợi ý hay không; 422 PUTAWAY_TARGET_NOT_BIN cho khu vực.
 */
export async function getSuggestionPacking(
  taskId: string,
  locationCode: string,
  signal?: AbortSignal,
): Promise<BinPacking> {
  const { data } = await api.get<unknown>(BIN_PACKING_API.suggestion(taskId, locationCode), {
    signal,
  });
  return beBinPackingSchema.parse(data);
}
