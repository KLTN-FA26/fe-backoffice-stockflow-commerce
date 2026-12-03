/**
 * WF-05 giao lại — API layer (BE `PutawayTripController`). Parse tại biên. Quét thùng của đơn tạm giữ dùng lại
 * `loadTripCarton` (cùng mọi luật quét của BE); cất thùng dùng lại `placeTripCarton`.
 */

import { PUTAWAY_API } from "@/constants";
import { api } from "@/lib/api/client";

import {
  beCartonBinOptionListSchema,
  beHeldOrderListSchema,
  tripAssignInputSchema,
} from "./redelivery-schemas";
import { beTripSchema } from "./trip-schemas";

import type { CartonBinOptions, HeldOrder, PutawayTrip } from "./types";

/** Đơn ON_HOLD có thùng hoàn về chờ ở khu xuất hàng của kho; `tripId` đánh dấu thùng đã trên xe chuyến này. */
export async function getHeldOrders(
  { warehouseId, tripId }: { warehouseId: string; tripId?: string },
  signal?: AbortSignal,
): Promise<HeldOrder[]> {
  const { data } = await api.get<unknown>(PUTAWAY_API.heldOrders, {
    params: tripId ? { warehouseId, tripId } : { warehouseId },
    signal,
  });
  return beHeldOrderListSchema.parse(data ?? []);
}

/** Ô kệ chọn được cho từng thùng còn trên xe, kèm sức chứa còn lại (m³). */
export async function getTripBinOptions(
  tripId: string,
  signal?: AbortSignal,
): Promise<CartonBinOptions[]> {
  const { data } = await api.get<unknown>(PUTAWAY_API.binOptions(tripId), { signal });
  return beCartonBinOptionListSchema.parse(data ?? []);
}

/**
 * Chọn ô kệ đích cho một thùng: BE dời chỗ giữ sang ô kệ đó (kiểm lại sức chứa sau khi trừ chỗ giữ của thùng khác —
 * 409 LOCATION_CAPACITY_EXCEEDED khi hết chỗ) và xếp lại điểm dừng.
 */
export async function assignTripBin({
  tripId,
  lpn,
  locationCode,
}: {
  tripId: string;
  lpn: string;
  locationCode: string;
}): Promise<PutawayTrip> {
  const body = tripAssignInputSchema.parse({ locationCode });
  const { data } = await api.put<unknown>(PUTAWAY_API.assignment(tripId, lpn), body);
  return beTripSchema.parse(data);
}
