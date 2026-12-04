/**
 * Điểm kho (hợp đồng Goong 04/12): tạo kho xong, BO đặt ngay điểm xuất phát tính km qua
 * `PUT /freight-settings/origins/{warehouseId}` (`sales-freight-budget-settings:UPDATE`; lần đầu luôn được, lần sau 409
 * `FREIGHT_ORIGIN_LOCKED`). Lỗi thì kho vẫn đã tạo, "Chưa có điểm" — đặt lại ở Cài đặt cước.
 */

import { z } from "zod";

import { ADDRESS_GEO_SOURCES } from "@/constants";
import { PRICING_API, PRICING_KEYS } from "@/constants/pricing-settings";

import { api } from "@/lib/api/client";
import { createMutation } from "@/lib/api/query-factory";
import { originAddress, originLatitude, originLongitude } from "@/lib/validation/pricing";

// FreightDistancePolicyRequests.Origin: version null = first set; geoSource GOONG (suggestion) | PIN (dragged pin).
// Cùng ràng buộc với ô điểm ở Cài đặt cước (khung Việt Nam, địa chỉ ≤ 500) — chặn ở FE với lỗi rõ tại ô "Điểm kho".
export const warehouseOriginBody = z
  .object({
    version: z.null(),
    address: originAddress,
    latitude: originLatitude,
    longitude: originLongitude,
    geoSource: z.enum(ADDRESS_GEO_SOURCES),
  })
  .strict();

export type WarehouseOriginBody = z.infer<typeof warehouseOriginBody>;

/** Thân trả về không cần đọc — màn Cài đặt cước tải lại danh sách điểm. */
export async function setWarehouseOrigin({
  warehouseId,
  body,
}: {
  warehouseId: string;
  body: WarehouseOriginBody;
}): Promise<void> {
  await api.put<unknown>(PRICING_API.origin(warehouseId), warehouseOriginBody.parse(body));
}

export const useSetWarehouseOrigin = createMutation(setWarehouseOrigin, {
  invalidate: [[PRICING_KEYS.freight]],
  showErrorToast: false,
});
