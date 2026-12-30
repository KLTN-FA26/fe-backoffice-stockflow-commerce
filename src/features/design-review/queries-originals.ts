import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { listDesignAssets, listDesignSourceFiles } from "./api-originals";
import { designKeys } from "./queries";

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
