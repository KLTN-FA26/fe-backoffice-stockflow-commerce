/**
 * Các lựa chọn in của mẫu một bản thiết kế, để người xem đề xuất khi trả lại (FE-02 §B5 `GET /print-methods/effective`,
 * quyền `product-print-methods:READ` — Sale, Quản lý KD, Điều phối đều có). Đọc không được thì hộp trả lại vẫn dùng
 * được, chỉ không có ô đề xuất.
 */

import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";

import { effectivePrintChoicesSchema } from "./schemas-return";

import type { EffectivePrintChoices } from "./schemas-return";

export async function getPrintChoices(
  sku: string,
  signal?: AbortSignal,
): Promise<EffectivePrintChoices> {
  const { data } = await api.get<unknown>("/print-methods/effective", { params: { sku }, signal });
  return effectivePrintChoicesSchema.parse(data);
}

export const printChoiceKeys = {
  all: ["design-print-choices"] as const,
  bySku: (sku: string) => [...printChoiceKeys.all, sku] as const,
};

/** Đúng mẫu `templateCode`: hình dạng và các lựa chọn, mỗi phần tử một cặp cách in + kiểu vùng in. */
export function usePrintChoices(
  sku: string | null | undefined,
  templateCode: string | null | undefined,
  enabled: boolean,
) {
  return useQuery({
    queryKey: printChoiceKeys.bySku(sku ?? ""),
    queryFn: ({ signal }) => getPrintChoices(sku ?? "", signal),
    ...QUERY_TIMES.detail,
    enabled: enabled && Boolean(sku),
    retry: false,
    select: (data) => {
      const template = data.templates.find(({ code }) => code === templateCode);
      return { shape: template?.shape ?? null, options: template?.options ?? [] };
    },
  });
}
