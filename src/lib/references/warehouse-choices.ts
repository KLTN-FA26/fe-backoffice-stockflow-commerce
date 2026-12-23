/**
 * Kho đang hoạt động để chọn, cho cả người không đọc được danh mục kho: có `warehouse-warehouses:READ` thì đọc
 * `/warehouses`, không thì lấy kho từ bảng sức chứa (`GET /warehouse-capacity`, `warehouse-capacity:READ`) — Điều phối sản
 * xuất chỉ có quyền sau. Cả hai đều chỉ gồm kho đang hoạt động.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import {
  SHARED_QUERY_ROOTS,
  WAREHOUSE_CAPACITY_PERMISSIONS,
  WAREHOUSE_PERMISSIONS,
} from "@/constants";
import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { usePermissionChecker } from "@/lib/auth";

import { useWarehouseOptions } from "./warehouse-options";

export interface WarehouseChoice {
  warehouseId: string;
  code: string;
  name: string;
}

const boardListSchema = z.array(
  z
    .object({ warehouseId: z.string(), warehouseCode: z.string(), warehouseName: z.string() })
    .transform((board) => ({
      warehouseId: board.warehouseId,
      code: board.warehouseCode,
      name: board.warehouseName,
    })),
);

export async function fetchBoardWarehouses(signal?: AbortSignal): Promise<WarehouseChoice[]> {
  const { data } = await api.get<unknown>("/warehouse-capacity", { signal });
  return boardListSchema.parse(data);
}

export function useWarehouseChoices(): {
  warehouses: WarehouseChoice[];
  isPending: boolean;
  unavailable: boolean;
} {
  const can = usePermissionChecker();
  const canList = can(WAREHOUSE_PERMISSIONS.read);
  const canBoard = !canList && can(WAREHOUSE_CAPACITY_PERMISSIONS.read);
  const list = useWarehouseOptions(canList);
  const board = useQuery({
    queryKey: [SHARED_QUERY_ROOTS.warehouseCapacity, "warehouse-choices"],
    queryFn: ({ signal }) => fetchBoardWarehouses(signal),
    enabled: canBoard,
    ...QUERY_TIMES.master,
  });
  const query = canList ? list : board;
  return {
    warehouses: query.data ?? [],
    isPending: (canList || canBoard) && query.isPending,
    unavailable: (!canList && !canBoard) || query.isError,
  };
}
