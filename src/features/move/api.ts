import { CARTON_SEARCH_MIN, COMBOBOX_MAX_ROWS } from "@/constants";
import { MOVE_API, MOVE_MESSAGES } from "@/constants/move";
import { STOCK_PACKAGE_API } from "@/constants/quarantine";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import {
  binSuggestionsDto,
  cartonDto,
  cartonOptionsDto,
  movedCartonsDto,
  moveCreateInput,
  warehouseLayoutDto,
} from "./schemas";

import type { z } from "zod";
import type {
  BinSuggestions,
  Carton,
  MovedCarton,
  MoveCreateInput,
  WarehouseLayout,
} from "./types";

// The shared client unwraps `{ success, data }` and turns failures into `ApiError` (errorCode,
// fieldErrors, correlationId). A success body that does not match the DTO is a contract failure.
function parseContract<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new ApiError(502, "INVALID_MOVE_CONTRACT", MOVE_MESSAGES.invalidContract);
  }
  return result.data;
}

/**
 * `POST /inventory/movements` — chuyển nguyên thùng theo LPN tới một vị trí, cả danh sách hoặc không thùng nào (docs 11
 * BR-04, BR-07). Idempotent theo `requestId`: gửi lại cùng id trả đúng các thùng đã chuyển; caller giữ một id cho mỗi bộ
 * (danh sách LPN, đích) — xem `useMoveRequestId`.
 */
export async function createMove(
  input: MoveCreateInput,
  requestId: string,
): Promise<MovedCarton[]> {
  const parsed = moveCreateInput.parse(input);
  const { data } = await api.post<unknown>(MOVE_API.move, {
    requestId,
    lpns: parsed.lpns,
    toLocation: parsed.toLocation,
  });
  return parseContract(movedCartonsDto, data);
}

/**
 * `GET /inventory/stock-packages/{lpn}` (inventory-stock-packages:READ) — tra một thùng vừa quét: SKU, lô, số cái và vị
 * trí hiện tại (docs 11 §3: LPN cho biết vị trí nguồn, người dùng không nhập).
 */
export async function getCarton(lpn: string, signal?: AbortSignal): Promise<Carton> {
  const { data } = await api.get<unknown>(MOVE_API.carton(lpn), { signal });
  return parseContract(cartonDto, data);
}

/**
 * `GET /inventory/stock-packages?warehouseId&q&status=IN_STOCK` (inventory-stock-packages:READ) — lựa chọn cho ô LPN của
 * bảng lệnh: thùng đang trong kho của tab, sắp theo LPN, một trang `COMBOBOX_MAX_ROWS`. `q` (một phần LPN) dưới
 * `CARTON_SEARCH_MIN` ký tự thì không gửi (BE 400) — khi đó trả các thùng đầu danh sách.
 */
export async function searchCartonOptions(warehouseId: string, q: string, signal?: AbortSignal) {
  const text = q.trim();
  const { data } = await api.get<unknown>(STOCK_PACKAGE_API.list, {
    params: {
      warehouseId,
      q: text.length >= CARTON_SEARCH_MIN ? text : undefined,
      status: "IN_STOCK",
      sort: "lpn,asc",
      page: 0,
      size: COMBOBOX_MAX_ROWS,
    },
    signal,
  });
  return parseContract(cartonOptionsDto, data);
}

/**
 * `GET /inventory/stock-packages/bin-suggestions?lpn=…&lpn=…` (BE #412, inventory-stock-items:UPDATE) — bin nhận được
 * mọi thùng trong danh sách (docs 11 BR-10). Spring đọc `lpn` lặp lại: gửi `lpn=A&lpn=B`, không phải `lpn[]=A`.
 */
export async function getBinSuggestions(
  lpns: readonly string[],
  signal?: AbortSignal,
): Promise<BinSuggestions> {
  const { data } = await api.get<unknown>(MOVE_API.binSuggestions, {
    params: { lpn: lpns },
    paramsSerializer: { indexes: null },
    signal,
  });
  return parseContract(binSuggestionsDto, data);
}

/** `GET /warehouses/{id}/layout` — the whole map (warehouse-locations:READ). */
export async function getWarehouseLayout(
  warehouseId: string,
  signal?: AbortSignal,
): Promise<WarehouseLayout> {
  const { data } = await api.get<unknown>(MOVE_API.layout(warehouseId), { signal });
  return parseContract(warehouseLayoutDto, data);
}
