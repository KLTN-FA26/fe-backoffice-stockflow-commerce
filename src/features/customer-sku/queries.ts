import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { customerSkuKeys } from "@/lib/references/customer-skus";

import { getCustomerSku, listCustomerSkus } from "./api";

import type { CustomerSkuListParams } from "./types";

/** Dưới khoá chung của SKU riêng: đổi trạng thái ở đâu thì trang này cũng tải lại. */
export const customerSkuPageKeys = {
  list: (params: CustomerSkuListParams) => [...customerSkuKeys.all, "listing", params] as const,
  detail: (id: string) => [...customerSkuKeys.all, "detail", id] as const,
};

export function useCustomerSkuList(params: CustomerSkuListParams) {
  return useQuery({
    queryKey: customerSkuPageKeys.list(params),
    queryFn: ({ signal }) => listCustomerSkus(params, signal),
    placeholderData: keepPreviousData,
    ...QUERY_TIMES.list,
  });
}

export function useCustomerSku(id: string) {
  return useQuery({
    queryKey: customerSkuPageKeys.detail(id),
    queryFn: ({ signal }) => getCustomerSku(id, signal),
    ...QUERY_TIMES.detail,
  });
}
