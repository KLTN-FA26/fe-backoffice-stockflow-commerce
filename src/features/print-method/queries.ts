import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { createDetailQuery, createQueryKeys } from "@/lib/api/query-factory";

import { getPrintMethod, listPrintMethods, listPrintProductTypes } from "./api";

import type { PrintMethodListParams } from "./api";

/** Khoá gốc `product-print-methods` (= mã resource BE). */
export const printMethodKeys = createQueryKeys<PrintMethodListParams>("product-print-methods");

/** Danh sách không phân trang — tải một lần, lọc ở FE theo cột. */
export function usePrintMethods(params: PrintMethodListParams = {}, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: printMethodKeys.list(params),
    queryFn: ({ signal }) => listPrintMethods(params, signal),
    ...QUERY_TIMES.list,
    enabled: options?.enabled !== false,
  });
}

export const usePrintMethod = createDetailQuery(printMethodKeys, getPrintMethod);

/** Loại sản phẩm in — khoá gốc riêng (`print-product-types`), màn loại sản phẩm (BO-10) dùng chung. */
export const printProductTypeKeys = { all: ["print-product-types"] as const };

export function usePrintProductTypes(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: printProductTypeKeys.all,
    queryFn: ({ signal }) => listPrintProductTypes(signal),
    ...QUERY_TIMES.list,
    enabled: options?.enabled !== false,
  });
}
