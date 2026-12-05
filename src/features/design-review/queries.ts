import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";

import {
  getArtifactDownloadUrl,
  getArtifactPreflight,
  getArtifactViewUrl,
  getDesign,
  getReviewRound,
  listDesignArtifacts,
  listDesignHistory,
  listReviewRounds,
} from "./api";

import type { PageParams, RoundListParams } from "./api";

export const designKeys = {
  all: ["designs"] as const,
  /** Mọi dữ liệu của một thiết kế (chi tiết, file, lịch sử, preflight, link) — để tải lại / bỏ cùng lúc. */
  design: (id: string) => [...designKeys.all, "design", id] as const,
  detail: (id: string) => [...designKeys.design(id), "detail"] as const,
  history: (id: string) => [...designKeys.design(id), "history"] as const,
  artifacts: (id: string) => [...designKeys.design(id), "artifacts"] as const,
  preflight: (id: string, artifactId: string) =>
    [...designKeys.design(id), "preflight", artifactId] as const,
  link: (id: string, artifactId: string) => [...designKeys.design(id), "link", artifactId] as const,
  viewLink: (id: string, artifactId: string) =>
    [...designKeys.design(id), "view-link", artifactId] as const,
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
