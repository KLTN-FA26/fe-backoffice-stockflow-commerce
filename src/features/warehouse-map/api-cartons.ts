/**
 * Hàng ở một vị trí — cảnh 3D (tem LPN thật trên thùng) và panel chi tiết của danh sách vị trí:
 *
 *   GET /inventory/stock-packages?location=                   (inventory-stock-packages:READ, BE StockPackageController)
 *   GET /inventory/stock-packages/location-summary?location=  (cùng quyền) — theo SKU, lô, trạng thái tồn
 *
 * `location` là ĐÚNG MỘT mã vị trí (không lọc theo tiền tố) nên mỗi vị trí một request — chỉ gọi cho kệ đang xem / vị trí
 * đang mở. Mặc định BE chỉ trả thùng còn sống (RECEIVING, IN_STOCK). Vị trí ở kho ngoài phạm vi → 403. Bản đồ vẫn chỉ
 * trực quan (BR-05).
 */

import { z } from "zod";

import { BIN_PACKING_API, WAREHOUSE_MAP_LIMITS as LIMITS } from "@/constants";
import { STOCK_PACKAGE_API } from "@/constants/quarantine";
import { api } from "@/lib/api/client";
import { bePageSchema } from "@/lib/api/page-schema";
import { beBinPackingSchema, beBinPackingsSchema } from "@/lib/domain/bin-packing";

import type { BinPacking } from "@/lib/domain/bin-packing";

/** BE `StockPackageResponse` — các field màn vị trí hiện; còn lại để `loose`. */
export const locationCartonsDto = bePageSchema(
  z
    .object({
      lpn: z.string(),
      sku: z.string().nullish(),
      locationCode: z.string().nullish(),
      lotNumber: z.string().nullish(),
      nominalQty: z.number().int().nullish(),
      onHand: z.number().int().nullish(),
      reserved: z.number().int().nullish(),
      status: z.string().nullish(),
    })
    .loose(),
);

export type LocationCarton = z.infer<typeof locationCartonsDto>["items"][number];

/** Một trang thùng của vị trí, sắp theo LPN; `total` để báo khi vị trí nhiều thùng hơn một trang. */
export interface LocationCartonPage {
  items: LocationCarton[];
  total: number;
}

export async function listLocationCartonPage(
  locationCode: string,
  signal?: AbortSignal,
): Promise<LocationCartonPage> {
  const { data } = await api.get<unknown>(STOCK_PACKAGE_API.list, {
    params: { location: locationCode, page: 0, size: LIMITS.binCartonSize, sort: "lpn" },
    signal,
  });
  const page = locationCartonsDto.parse(data);
  return { items: page.items, total: page.totalElements };
}

export async function listLocationCartons(
  locationCode: string,
  signal?: AbortSignal,
): Promise<LocationCarton[]> {
  return (await listLocationCartonPage(locationCode, signal)).items;
}

/**
 * BE `StockPackageLocationLineResponse`: một dòng theo SKU, lô, trạng thái tồn — số thùng (thùng trong kho luôn
 * nguyên thùng), số cái trong các thùng đó, số cái lẻ (hàng trả lại, báo hỏng chưa đóng thùng) và tổng.
 */
export const locationSummaryDto = z.array(
  z.object({
    sku: z.string(),
    lotNumber: z.string().nullish(),
    status: z.string(),
    wholeCartons: z.number().int(),
    wholeCartonUnits: z.number().int(),
    looseUnits: z.number().int(),
    totalUnits: z.number().int(),
  }),
);

export type LocationSummaryLine = z.infer<typeof locationSummaryDto>[number];

/** 404 LOCATION_NOT_FOUND khi mã không còn; 403 khi vị trí ở kho ngoài phạm vi người xem. */
export async function getLocationSummary(
  locationCode: string,
  signal?: AbortSignal,
): Promise<LocationSummaryLine[]> {
  const { data } = await api.get<unknown>(STOCK_PACKAGE_API.locationSummary, {
    params: { location: locationCode },
    signal,
  });
  return locationSummaryDto.parse(data);
}

/**
 * Xếp thử một ô kệ như đang đứng — thùng trong ô và chỗ chuyến cất đang giữ (owner 2026-12-04; docs 06 BR-19). Cùng
 * quyền `inventory-stock-packages:READ`; 404 LOCATION_NOT_FOUND cho mã không phải BIN, 403 ngoài phạm vi kho.
 */
export async function getBinPacking(
  locationCode: string,
  signal?: AbortSignal,
): Promise<BinPacking> {
  const { data } = await api.get<unknown>(BIN_PACKING_API.bin, {
    params: { locationCode },
    signal,
  });
  return beBinPackingSchema.parse(data);
}

/**
 * Xếp thử mọi ô kệ CÓ HÀNG của một kho — toàn cảnh 3D (owner 2026-12-05): một request, mỗi thùng thật với cỡ mm và
 * một chỗ đứng tham khảo. 403 ngoài phạm vi kho.
 */
export async function getWarehousePacking(
  warehouseId: string,
  signal?: AbortSignal,
): Promise<BinPacking[]> {
  const { data } = await api.get<unknown>(BIN_PACKING_API.warehouse, {
    params: { warehouseId },
    signal,
  });
  return beBinPackingsSchema.parse(data).bins;
}

/** Xếp thử mọi ô của một kệ (cả ô trống) — khi xem riêng một kệ. `shelfCode` là mã kệ (`A01`). */
export async function getShelfPacking(
  warehouseId: string,
  shelfCode: string,
  signal?: AbortSignal,
): Promise<BinPacking[]> {
  const { data } = await api.get<unknown>(BIN_PACKING_API.shelf, {
    params: { warehouseId, shelfCode },
    signal,
  });
  return beBinPackingsSchema.parse(data).bins;
}
