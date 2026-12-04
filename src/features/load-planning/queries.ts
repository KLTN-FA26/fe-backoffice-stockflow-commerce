import { useQuery } from "@tanstack/react-query";

import { SHARED_QUERY_ROOTS } from "@/constants";
import { CONSOLIDATION_SETTING_PERMISSIONS } from "@/constants/permissions";
import { useCan } from "@/lib/auth";
import { createDetailQuery, createListQuery, createQueryKeys } from "@/lib/api/query-factory";
import { QUERY_TIMES } from "@/lib/api/query-client";

import {
  getConsolidationSetting,
  getLoadPlan,
  getLoadPlanLayouts,
  getLoadPlanReconciliation,
  listActiveVehicleTypes,
  listLoadPlanCandidates,
  listLoadPlans,
} from "./api";

import type { ListLoadPlanParams } from "./api";
import type { PlanDetail, PlanRow } from "./plan-types";

/**
 * Khoá gốc `fulfillment-load-plans`: mọi mutation làm mới danh sách, chi tiết, bố cục, đối chiếu và danh sách lô ứng
 * viên (kiện được giữ / thả) qua `all`.
 */
export const loadPlanKeys = {
  ...createQueryKeys<ListLoadPlanParams>("fulfillment-load-plans"),
  layouts: (id: string) => ["fulfillment-load-plans", "layouts", id] as const,
  reconciliation: (id: string) => ["fulfillment-load-plans", "reconciliation", id] as const,
  candidates: (warehouseId: string, loadPlanId = "") =>
    ["fulfillment-load-plans", "candidates", warehouseId, loadPlanId] as const,
  vehicleTypes: ["fulfillment-load-plans", "vehicle-types"] as const,
  /** Công tắc ghép đơn (VC-13) — dưới root dùng chung với màn tham số vận chuyển. */
  consolidationSetting: [SHARED_QUERY_ROOTS.consolidationSetting, "load-planning"] as const,
};

export const useLoadPlans = createListQuery<PlanRow, ListLoadPlanParams>(
  loadPlanKeys,
  listLoadPlans,
);

export const useLoadPlan = createDetailQuery<PlanDetail>(loadPlanKeys, getLoadPlan);

/** Bố cục các xe; chỉ tải khi kế hoạch đã có xe. */
export function useLoadPlanLayouts(id: string, enabled: boolean) {
  return useQuery({
    queryKey: loadPlanKeys.layouts(id),
    queryFn: ({ signal }) => getLoadPlanLayouts(id, signal),
    enabled: enabled && !!id,
    ...QUERY_TIMES.detail,
  });
}

export function useLoadPlanReconciliation(id: string, enabled: boolean) {
  return useQuery({
    queryKey: loadPlanKeys.reconciliation(id),
    queryFn: ({ signal }) => getLoadPlanReconciliation(id, signal),
    enabled: enabled && !!id,
    ...QUERY_TIMES.detail,
  });
}

/** Lô giao nguyên xe chờ xuất của kho; `loadPlanId` tính kiện của chính kế hoạch đó là còn trống. */
export function useLoadPlanCandidates(warehouseId: string, loadPlanId?: string, enabled = true) {
  return useQuery({
    queryKey: loadPlanKeys.candidates(warehouseId, loadPlanId),
    queryFn: ({ signal }) => listLoadPlanCandidates(warehouseId, loadPlanId, signal),
    enabled: !!warehouseId && enabled,
    // Người khác lập kế hoạch cùng lúc thì lô biến mất khỏi danh sách: không giữ bản cũ lâu
    ...QUERY_TIMES.tracking,
  });
}

/**
 * Công tắc ghép đơn hiện tại (VC-13) cho màn lập kế hoạch mới. Khoá dưới root dùng chung `consolidationSetting` (màn tham số
 * đổi công tắc thì màn này tải lại), nhánh riêng vì hình dạng dữ liệu khác. Không có quyền đọc / lỗi → `null` (không biết):
 * màn không khoá trước, BE vẫn chặn (409 LOAD_PLAN_CONSOLIDATION_OFF).
 */
export function useConsolidationAllowed(): boolean | null {
  // Backend phải re-check (VC-13): khoá trên màn chỉ là báo trước
  const canRead = useCan(CONSOLIDATION_SETTING_PERMISSIONS.read);
  const query = useQuery({
    queryKey: loadPlanKeys.consolidationSetting,
    queryFn: ({ signal }) => getConsolidationSetting(signal),
    enabled: canRead,
    ...QUERY_TIMES.detail,
  });
  return query.data ?? null;
}

export function useActiveVehicleTypes() {
  return useQuery({
    queryKey: loadPlanKeys.vehicleTypes,
    queryFn: ({ signal }) => listActiveVehicleTypes(signal),
    ...QUERY_TIMES.master,
  });
}
