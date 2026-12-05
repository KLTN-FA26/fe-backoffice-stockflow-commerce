import { useQueries } from "@tanstack/react-query";

import { WAREHOUSE_PERMISSIONS } from "@/constants";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { useAssignedWarehouses, useCan } from "@/lib/auth";
import { useWarehouseDirectory, warehouseOptionLabel } from "@/lib/references/warehouse-options";

import { listLoadPlanCandidates } from "./api";
import { loadPlanKeys } from "./queries";

import type { CandidateShipment } from "./plan-types";

/** Một kho người dùng được xem lô chờ xuất, kèm nhãn "mã · tên" để hiện. */
export interface CandidateWarehouse {
  warehouseId: string;
  label: string;
}

/**
 * Lô giao chờ xuất của mọi kho người dùng được làm việc (BE chỉ nhận một `warehouseId` mỗi lần, và từng lô không mang
 * kho — nên hỏi từng kho rồi gắn kho cho lô ở đây). `warehouseOf`: mã lô → mã kho.
 */
export interface WarehouseCandidates {
  data: CandidateShipment[] | undefined;
  isPending: boolean;
  /** Chỉ khi MỌI kho đều lỗi — một kho lỗi (vd ngoài phạm vi) mà kho khác tải được thì bỏ qua, không báo. */
  isError: boolean;
  error: Error | null;
  warehouseOf: ReadonlyMap<string, string>;
}

interface CandidateResult {
  data: CandidateShipment[] | undefined;
  isPending: boolean;
  isError: boolean;
  error: Error | null;
}

/** Gộp kết quả từng kho thành một danh sách; `results[i]` là của `warehouseIds[i]`. */
export function mergeWarehouseCandidates(
  warehouseIds: readonly string[],
  results: readonly CandidateResult[],
): WarehouseCandidates {
  const warehouseOf = new Map<string, string>();
  const data: CandidateShipment[] = [];
  results.forEach((result, index) => {
    for (const candidate of result.data ?? []) {
      warehouseOf.set(candidate.shipmentId, warehouseIds[index] ?? "");
      data.push(candidate);
    }
  });
  const allFailed = results.length > 0 && results.every((result) => result.isError);
  return {
    data: allFailed ? undefined : data,
    isPending: results.some((result) => result.isPending),
    isError: allFailed,
    error: results.find((result) => result.isError)?.error ?? null,
    warehouseOf,
  };
}

/**
 * Kho mà màn lập kế hoạch tìm lô chờ xuất: vai trò giới hạn theo kho → các kho được gán (`/identity/me/permissions`);
 * vai trò khác → mọi kho đang hoạt động. `linkedWarehouse` (lối vào `?warehouse=` từ trạm kiểm thùng / chi tiết đơn)
 * luôn được thêm để lô nêu trong URL vẫn chọn sẵn được, kể cả khi người dùng không đọc được danh mục kho.
 * Danh mục kho chỉ để lấy tên (cần `warehouse-warehouses:READ`); thiếu thì nhãn là mã kho. UI-only — BE giới hạn theo kho.
 */
export function useCandidateWarehouses(linkedWarehouse: string | null): {
  warehouses: CandidateWarehouse[];
  isPending: boolean;
} {
  const assigned = useAssignedWarehouses();
  const canReadDirectory = useCan(WAREHOUSE_PERMISSIONS.read);
  const directory = useWarehouseDirectory(canReadDirectory);
  const known = directory.data ?? [];
  const named = (warehouseId: string, fallback: string) => {
    const found = known.find((warehouse) => warehouse.warehouseId === warehouseId);
    return found ? warehouseOptionLabel(found) : fallback;
  };
  const warehouses: CandidateWarehouse[] =
    assigned.scope === "restricted"
      ? assigned.warehouses.map(({ id, prefix }) => ({
          warehouseId: id,
          label: named(id, prefix),
        }))
      : known
          .filter((warehouse) => warehouse.active)
          .map((warehouse) => ({
            warehouseId: warehouse.warehouseId,
            label: warehouseOptionLabel(warehouse),
          }));
  if (linkedWarehouse && !warehouses.some((w) => w.warehouseId === linkedWarehouse))
    warehouses.push({
      warehouseId: linkedWarehouse,
      label: named(linkedWarehouse, linkedWarehouse),
    });
  return {
    warehouses,
    isPending: assigned.isLoading || (canReadDirectory && directory.isPending),
  };
}

/** Lô chờ xuất của từng kho (cùng khoá truy vấn với `useLoadPlanCandidates`) gộp lại, mỗi lô gắn kho của nó. */
export function useWarehouseCandidates(
  warehouses: readonly CandidateWarehouse[],
  enabled: boolean,
): WarehouseCandidates {
  const warehouseIds = warehouses.map((warehouse) => warehouse.warehouseId);
  const results = useQueries({
    queries: warehouseIds.map((warehouseId) => ({
      queryKey: loadPlanKeys.candidates(warehouseId),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        listLoadPlanCandidates(warehouseId, undefined, signal),
      enabled,
      // Người khác lập kế hoạch cùng lúc thì lô biến mất khỏi danh sách: không giữ bản cũ lâu
      ...QUERY_TIMES.tracking,
    })),
  });
  return mergeWarehouseCandidates(warehouseIds, results);
}
