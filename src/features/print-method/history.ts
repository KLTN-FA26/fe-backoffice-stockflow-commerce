/**
 * Lịch sử cấu hình in — DTO + API + query (FE-02 §B4; BE `PrintMethodController.changes`, `PrintRuleChangeResponse`).
 * `GET /print-methods/changes`, mọi tham số tuỳ chọn, mới nhất trước, phân trang server. Quyền `product-print-methods:READ`.
 */

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api/client";
import { bePageSchema } from "@/lib/api/page-schema";
import { omittedOrNull } from "@/lib/validation/primitives";

import { printMethodKeys } from "./queries";

/** `before` / `after`: cột của dòng theo tên trường API, giá trị JSON tự do (số, chữ, boolean, mảng, null). */
const rowSnapshot = omittedOrNull(z.record(z.string(), z.unknown()));

export const printRuleChangeSchema = z.object({
  id: z.string(),
  /** Các dòng của một lần lưu chung id. */
  changeSetId: z.string(),
  tier: z.string(),
  action: z.string(),
  printMethodId: omittedOrNull(z.string()),
  printMethodCode: omittedOrNull(z.string()),
  printProductTypeId: omittedOrNull(z.string()),
  printProductTypeCode: omittedOrNull(z.string()),
  variantId: omittedOrNull(z.string()),
  variantSku: omittedOrNull(z.string()),
  printLayout: omittedOrNull(z.string()),
  /** null khi CREATE. */
  before: rowSnapshot,
  /** null khi DELETE. */
  after: rowSnapshot,
  reason: omittedOrNull(z.string()),
  changedAt: z.string(),
  changedById: omittedOrNull(z.string()),
  changedByName: omittedOrNull(z.string()),
  /** Cấp MATERIAL (chất liệu in, 2026-12-20). */
  printMaterialId: z.string().nullish(),
  printMaterialCode: z.string().nullish(),
});

export const printRuleChangePageSchema = bePageSchema(printRuleChangeSchema);

export type PrintRuleChange = z.infer<typeof printRuleChangeSchema>;

export interface PrintHistoryParams {
  printMethodId?: string;
  printProductTypeId?: string;
  variantId?: string;
  tier?: string;
  printLayout?: string;
  printMaterialId?: string;
  page: number;
  size: number;
}

export async function listPrintRuleChanges(params: PrintHistoryParams, signal?: AbortSignal) {
  const { data } = await api.get<unknown>("/print-methods/changes", { params, signal });
  return printRuleChangePageSchema.parse(data);
}

/** Dưới gốc `product-print-methods`: lưu cách in / ma trận / ngoại lệ làm mới lịch sử. */
export const printHistoryKeys = {
  all: [...printMethodKeys.all, "changes"] as const,
  list: (params: PrintHistoryParams) => [...printMethodKeys.all, "changes", params] as const,
};

export function usePrintHistory(params: PrintHistoryParams, enabled: boolean) {
  return useQuery({
    queryKey: printHistoryKeys.list(params),
    queryFn: ({ signal }) => listPrintRuleChanges(params, signal),
    enabled,
    placeholderData: keepPreviousData,
    // Loại sản phẩm in có khoá gốc riêng — luôn đọc lại khi mở màn để thấy thay đổi mới.
    staleTime: 0,
  });
}
