import { keepPreviousData, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";

import { DESIGN_REVIEW_LABELS } from "@/constants";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

import {
  checkCustomerSku,
  getArtifactDownloadUrl,
  getArtifactPreflight,
  getArtifactViewUrl,
  getDesign,
  getPlateOptions,
  getReviewRound,
  listDesignArtifacts,
  listDesignAssets,
  listDesignHistory,
  listDesignSourceFiles,
  listReviewRounds,
} from "./api";

import { designReviewErrorMessage } from "./errors";
import { checkCustomerSkuInput } from "./selectors";

import type { PageParams, RoundListParams } from "./api";

export const designKeys = {
  all: ["designs"] as const,
  /** Mọi dữ liệu của một thiết kế (chi tiết, file, lịch sử, preflight, link) — để tải lại / bỏ cùng lúc. */
  design: (id: string) => [...designKeys.all, "design", id] as const,
  detail: (id: string) => [...designKeys.design(id), "detail"] as const,
  history: (id: string) => [...designKeys.design(id), "history"] as const,
  artifacts: (id: string) => [...designKeys.design(id), "artifacts"] as const,
  assets: (id: string) => [...designKeys.design(id), "assets"] as const,
  sourceFiles: (id: string) => [...designKeys.design(id), "source-files"] as const,
  preflight: (id: string, artifactId: string) =>
    [...designKeys.design(id), "preflight", artifactId] as const,
  link: (id: string, artifactId: string) => [...designKeys.design(id), "link", artifactId] as const,
  viewLink: (id: string, artifactId: string) =>
    [...designKeys.design(id), "view-link", artifactId] as const,
  skuCheck: (id: string, sku: string) => [...designKeys.design(id), "sku-check", sku] as const,
  plateOptions: (id: string) => [...designKeys.design(id), "plate-options"] as const,
};

/** Vòng duyệt dự án. `all` để invalidate cả danh sách lẫn chi tiết sau khi quyết định. */
export const roundKeys = {
  all: ["design-review-rounds"] as const,
  lists: () => [...roundKeys.all, "list"] as const,
  list: (params: RoundListParams) => [...roundKeys.lists(), params] as const,
  details: () => [...roundKeys.all, "detail"] as const,
  detail: (id: string) => [...roundKeys.details(), id] as const,
};

/** Lịch sử lọc / phân trang ở FE (BE không có tham số lọc) → tải tối đa `Pages.MAX_PAGE_SIZE` dòng mới nhất. */
const HISTORY_PAGE: PageParams = { page: 0, size: 200 };

export function useReviewRounds(params: RoundListParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: roundKeys.list(params),
    queryFn: ({ signal }) => listReviewRounds(params, signal),
    placeholderData: keepPreviousData,
    ...QUERY_TIMES.list,
    enabled: options?.enabled !== false,
  });
}

export function useReviewRound(id: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: roundKeys.detail(id),
    queryFn: ({ signal }) => getReviewRound(id, signal),
    ...QUERY_TIMES.detail,
    enabled: options?.enabled !== false,
  });
}

export function useDesign(id: string | null | undefined, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: designKeys.detail(id ?? ""),
    queryFn: ({ signal }) => getDesign(id ?? "", signal),
    ...QUERY_TIMES.detail,
    enabled: !!id && options?.enabled !== false,
  });
}

export function useDesignHistory(id: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: designKeys.history(id),
    queryFn: ({ signal }) => listDesignHistory(id, HISTORY_PAGE, signal),
    ...QUERY_TIMES.detail,
    enabled: options?.enabled !== false,
  });
}

export function useDesignArtifacts(id: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: designKeys.artifacts(id),
    queryFn: ({ signal }) => listDesignArtifacts(id, signal),
    ...QUERY_TIMES.detail,
    enabled: options?.enabled !== false,
  });
}

/** Ảnh gốc khách tải lên bản thiết kế. */
export function useDesignAssets(id: string) {
  return useQuery({
    queryKey: designKeys.assets(id),
    queryFn: ({ signal }) => listDesignAssets(id, signal),
    ...QUERY_TIMES.detail,
  });
}

/** File nguồn (AI, PDF…) khách đính kèm. */
export function useDesignSourceFiles(id: string) {
  return useQuery({
    queryKey: designKeys.sourceFiles(id),
    queryFn: ({ signal }) => listDesignSourceFiles(id, signal),
    ...QUERY_TIMES.detail,
  });
}

/** Chỉ chạy khi người duyệt mở khối kiểm tra (BE tải file về kiểm lại); kết quả không đổi với cùng file. */
export function useArtifactPreflight(id: string, artifactId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: designKeys.preflight(id, artifactId ?? ""),
    queryFn: ({ signal }) => getArtifactPreflight(id, artifactId ?? "", signal),
    ...QUERY_TIMES.master,
    // Mỗi lần gọi BE tải lại file in (tới 50 MB) để kiểm: không tự thử lại khi hết giờ; người duyệt bấm "Thử lại".
    retry: false,
    enabled: enabled && !!artifactId,
  });
}

/** Link ký ngắn hạn (BE `no-store`): luôn lấy mới, không giữ lâu trong cache. */
export const artifactLinkOptions = (id: string, artifactId: string) => ({
  queryKey: designKeys.link(id, artifactId),
  queryFn: ({ signal }: { signal?: AbortSignal }) => getArtifactDownloadUrl(id, artifactId, signal),
  staleTime: 0,
  gcTime: 30_000,
});

/** "Tải về": lấy link mới ngay lúc bấm (link cũ có thể đã hết hạn). */
export function useFetchArtifactLink(id: string) {
  const queryClient = useQueryClient();
  return (artifactId: string) => queryClient.fetchQuery(artifactLinkOptions(id, artifactId));
}

/** Link xem (BE `inline`), cùng nhịp với link tải: luôn lấy mới, không giữ lâu. */
const artifactViewLinkOptions = (id: string, artifactId: string) => ({
  queryKey: designKeys.viewLink(id, artifactId),
  queryFn: ({ signal }: { signal?: AbortSignal }) => getArtifactViewUrl(id, artifactId, signal),
  staleTime: 0,
  gcTime: 30_000,
});

/** "Xem": lấy link xem mới ngay lúc bấm để trình duyệt mở file (PDF, ảnh) ở tab mới. */
export function useFetchArtifactViewLink(id: string) {
  const queryClient = useQueryClient();
  return (artifactId: string) => queryClient.fetchQuery(artifactViewLinkOptions(id, artifactId));
}

/** Chờ người duyệt ngừng gõ rồi mới hỏi BE SKU còn trống không. */
const SKU_CHECK_DEBOUNCE_MS = 300;

export interface CustomerSkuEntry {
  designId: string;
  /** SKU quy cách gốc của thiết kế; vắng thì không cấp được SKU riêng. */
  sourceSku: string | null | undefined;
  value: string;
}

export type CustomerSkuState =
  | { status: "ok"; code: string; message: null }
  | { status: "checking"; code: string; message: null }
  | { status: "invalid" | "refused"; code: string | null; message: string };

/**
 * Trạng thái từng ô SKU riêng (kltn-docs 12 §4.5, chốt lại 2026-12-05): sai luật → báo ngay ở FE; đúng luật → hỏi BE
 * (`GET /designs/{id}/customer-sku-check`, sau 300 ms ngừng gõ) có trùng SKU riêng khác / SKU quy cách không. Kết quả
 * không cache lâu: người khác có thể lấy mã bất cứ lúc nào, và lúc duyệt BE vẫn kiểm lại.
 */
export function useCustomerSkuStates(entries: readonly CustomerSkuEntry[]): CustomerSkuState[] {
  const local = entries.map((entry) =>
    entry.sourceSku
      ? checkCustomerSkuInput(entry.sourceSku, entry.value)
      : { code: null, problem: DESIGN_REVIEW_LABELS.customerSkuNoSource },
  );
  const settled = useDebouncedValue(
    local.map((l) => l.code ?? "").join("\n"),
    SKU_CHECK_DEBOUNCE_MS,
  ).split("\n");
  const checks = useQueries({
    queries: entries.map((entry, i) => {
      const code = local[i]?.code ?? "";
      return {
        queryKey: designKeys.skuCheck(entry.designId, code),
        queryFn: ({ signal }: { signal?: AbortSignal }) =>
          checkCustomerSku(entry.designId, code, signal),
        enabled: code !== "" && settled[i] === code,
        retry: false,
        staleTime: 0,
        gcTime: 30_000,
      };
    }),
  });
  return local.map((l, i): CustomerSkuState => {
    if (l.code === null) return { status: "invalid", code: null, message: l.problem };
    const check = checks[i];
    if (check?.isError)
      return { status: "refused", code: l.code, message: designReviewErrorMessage(check.error) };
    if (check?.isSuccess && check.data === l.code)
      return { status: "ok", code: l.code, message: null };
    return { status: "checking", code: l.code, message: null };
  });
}

/**
 * The plate choices of a design waiting for the coordinator (`GET /designs/{id}/plate-options`), read when the approve
 * dialog opens. Never kept long: a parent's set can be retired or expire meanwhile, and the approval checks again.
 */
const plateOptionsQuery = (id: string, enabled: boolean) => ({
  queryKey: designKeys.plateOptions(id),
  queryFn: ({ signal }: { signal?: AbortSignal }) => getPlateOptions(id, signal),
  staleTime: 0,
  gcTime: 60_000,
  retry: false,
  enabled: enabled && id !== "",
});

export function usePlateOptions(id: string, enabled: boolean) {
  return useQuery(plateOptionsQuery(id, enabled));
}

/** One plate options query per design of a round approval, in the order given. */
export function usePlateOptionsOf(ids: readonly string[], enabled: boolean) {
  return useQueries({ queries: ids.map((id) => plateOptionsQuery(id, enabled)) });
}
