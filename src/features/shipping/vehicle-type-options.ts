/**
 * Shipping — loại xe cho tên hiển thị trên thẻ "Xe của kế hoạch" (`GET /fulfillment/vehicle-types`, cần
 * `fulfillment-vehicle-types:READ`): chỉ trường màn dùng — không import feature loại xe (feature-architecture). Danh mục hiếm
 * đổi nên giữ lâu như dữ liệu master.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { PAGE_SIZE } from "@/constants";

import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";

import { carrierKeys } from "./queries";

const beVehicleTypeOptionSchema = z.object({
  vehicleTypeId: z.string(),
  code: z.string(),
  name: z.string(),
  status: z.string().nullish(),
});
const beVehicleTypeOptionPageSchema = z.object({ items: z.array(beVehicleTypeOptionSchema) });

export type VehicleTypeOption = z.infer<typeof beVehicleTypeOptionSchema>;

/** Loại xe mọi trạng thái (một chuyến có thể trỏ loại xe đã ngừng dùng). */
export async function listVehicleTypeOptions(signal?: AbortSignal): Promise<VehicleTypeOption[]> {
  const { data } = await api.get<unknown>("/fulfillment/vehicle-types", {
    params: { page: 0, size: PAGE_SIZE.masterData, sort: "name,asc" },
    signal,
  });
  return beVehicleTypeOptionPageSchema.parse(data).items;
}

export function useVehicleTypeOptions(enabled: boolean) {
  return useQuery({
    queryKey: [...carrierKeys.all, "vehicle-type-options"] as const,
    queryFn: ({ signal }) => listVehicleTypeOptions(signal),
    enabled,
    ...QUERY_TIMES.master,
  });
}
