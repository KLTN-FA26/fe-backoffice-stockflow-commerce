import { QUARANTINE_API } from "@/constants/quarantine";

import {
  quarantineInput,
  releasedPutawayTaskDto,
  stockPackageDetailDto,
  stockPackageListInput,
  stockPackagePageDto,
} from "./quarantine-schemas";
import { quarantinedReturnListDto } from "./quarantine-return-schemas";
import { inventoryRequest } from "./transport";

import type { QuarantineInput, StockPackageListParams } from "./quarantine-types";

/**
 * Thùng của một khu (BE `GET /inventory/stock-packages?location=`): mặc định thùng còn sống (RECEIVING, IN_STOCK), sắp theo
 * LPN. BE trả 403 khi vị trí thuộc kho người dùng không được xem.
 */
export function listCartons(params: StockPackageListParams, signal?: AbortSignal) {
  return inventoryRequest(
    { url: QUARANTINE_API.list, params: stockPackageListInput.parse(params), signal },
    stockPackagePageDto,
  );
}

export function getCarton(lpn: string, signal?: AbortSignal) {
  return inventoryRequest({ url: QUARANTINE_API.carton(lpn), signal }, stockPackageDetailDto);
}

/** Cách ly nguyên thùng (docs 20 §4.8 bước 1): BE trả thùng như nó đang là sau khi cách ly. */
export function quarantineCarton(lpn: string, input: QuarantineInput) {
  return inventoryRequest(
    { url: QUARANTINE_API.quarantine(lpn), method: "POST", data: quarantineInput.parse(input) },
    stockPackageDetailDto,
  );
}

/**
 * Gỡ cách ly (docs 20 §4.8 bước 3): mở nhiệm vụ cất hàng nguồn QUARANTINE_RELEASE; gọi lại trả đúng nhiệm vụ đó.
 * `returnReceiptId` (WF-05): đang xử lý thùng của một phiếu hoàn → BE từ chối thùng không về theo phiếu đó.
 */
export function releaseCarton(lpn: string, returnReceiptId?: string | null) {
  return inventoryRequest(
    {
      url: QUARANTINE_API.release(lpn),
      method: "POST",
      params: returnReceiptId ? { returnReceiptId } : undefined,
    },
    releasedPutawayTaskDto,
  );
}

/**
 * WF-05 (docs 20 §4.4, 17 §4.15): phiếu nhập hàng hoàn đã xác nhận còn thùng đang cách ly, kèm đơn / shipment / ca giao
 * thất bại (BE `GET /inventory/stock-packages/quarantine-returns`). Không có `warehouseId` → mọi kho người dùng được xem.
 */
export function listQuarantinedReturns(warehouseId: string | null, signal?: AbortSignal) {
  return inventoryRequest(
    { url: QUARANTINE_API.returns, params: warehouseId ? { warehouseId } : undefined, signal },
    quarantinedReturnListDto,
  );
}
