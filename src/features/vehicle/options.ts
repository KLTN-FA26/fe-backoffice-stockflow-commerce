/**
 * Lựa chọn cho form xe: loại xe đang dùng (xe tải / bán tải — BR-48: container không phải xe của công ty) và kho.
 * Loại xe đọc thẳng `GET /fulfillment/vehicle-types` dưới gốc `SHARED_QUERY_ROOTS.vehicleTypes` (không import feature
 * `vehicle-type`); kho qua `lib/references`. Kho của người gắn kho lọc theo kho được gán — Backend phải re-check.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { PAGE_SIZE, SHARED_QUERY_ROOTS, VEHICLE_TYPE_KIND, VEHICLE_TYPE_KINDS } from "@/constants";
import { api } from "@/lib/api/client";
import { bePageSchema } from "@/lib/api/page-schema";
import { QUERY_TIMES } from "@/lib/api/query-client";

import type { AssignedWarehouses } from "@/lib/auth/assigned-warehouses";
import type { WarehouseOption } from "@/lib/references/warehouse-options";

const typeOptionSchema = z.object({
  vehicleTypeId: z.string(),
  code: z.string(),
  name: z.string(),
  kind: z.enum(VEHICLE_TYPE_KINDS),
});

export type VehicleTypeOption = z.infer<typeof typeOptionSchema>;

export async function listFleetVehicleTypes(signal?: AbortSignal): Promise<VehicleTypeOption[]> {
  const { data } = await api.get<unknown>("/fulfillment/vehicle-types", {
    params: { page: 0, size: PAGE_SIZE.masterData, status: "ACTIVE", sort: "name,asc" },
    signal,
  });
  // BR-48 (XR-1): xe của công ty là xe tải hoặc bán tải — BE từ chối container (VEHICLE_TYPE_NOT_FOR_FLEET)
  return bePageSchema(typeOptionSchema)
    .parse(data)
    .items.filter((t) => t.kind !== VEHICLE_TYPE_KIND.CONTAINER);
}

export function useFleetVehicleTypes(enabled = true) {
  return useQuery({
    queryKey: [SHARED_QUERY_ROOTS.vehicleTypes, "fleet-options"],
    queryFn: ({ signal }) => listFleetVehicleTypes(signal),
    enabled,
    ...QUERY_TIMES.master,
  });
}

export const vehicleTypeOptionLabel = (t: Pick<VehicleTypeOption, "code" | "name">) =>
  `${t.code} · ${t.name}`;

/** Kho người dùng được khai báo xe: người gắn kho chỉ thấy kho được gán; phạm vi khác thấy mọi kho đang hoạt động. */
export function declarableWarehouses(
  all: readonly WarehouseOption[],
  assigned: Pick<AssignedWarehouses, "scope" | "warehouses">,
): WarehouseOption[] {
  if (assigned.scope !== "restricted") return [...all];
  const ids = new Set(assigned.warehouses.map((w) => w.id));
  return all.filter((w) => ids.has(w.warehouseId));
}
