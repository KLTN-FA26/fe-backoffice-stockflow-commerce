/**
 * Tổng hợp in theo dự án cho Điều phối (FE-02 §B8 `GET /design-projects/{projectId}/print-summary`, quyền
 * `design-designs:APPROVE`): số bản ở khách / chờ Sale (chỉ đếm), bảng bản chờ duyệt kỹ thuật + đã duyệt, tổng theo cách
 * in. Dự án không có: 404. Parse tại biên.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { omittedOrNull } from "@/lib/validation/primitives";

import { roundKeys } from "./queries";

export const projectPrintSummarySchema = z.object({
  projectId: z.string(),
  projectName: z.string(),
  withCustomer: z.number().int(),
  waitingForSales: z.number().int(),
  designs: z.array(
    z.object({
      designId: z.string(),
      name: z.string(),
      status: z.string(),
      stage: z.string(),
      methodCode: omittedOrNull(z.string()),
      methodName: omittedOrNull(z.string()),
      layout: omittedOrNull(z.string()),
      modelKind: z.string().nullish(),
      machineColourCount: omittedOrNull(z.number().int()),
      confirmedColourCount: omittedOrNull(z.number().int()),
      confirmedPlateCount: omittedOrNull(z.number().int()),
      reviewFlagCount: z.number().int(),
      fileRoles: z
        .array(z.string())
        .nullish()
        .transform((roles) => roles ?? []),
      sourceFileCount: z.number().int(),
    }),
  ),
  byMethod: z.array(
    z.object({
      methodCode: omittedOrNull(z.string()),
      methodName: omittedOrNull(z.string()),
      designs: z.number().int(),
      byStage: z.record(z.string(), z.number().int()),
      reviewFlags: z.number().int(),
      sourceFiles: z.number().int(),
    }),
  ),
});
export type ProjectPrintSummary = z.infer<typeof projectPrintSummarySchema>;

export async function getProjectPrintSummary(
  projectId: string,
  signal?: AbortSignal,
): Promise<ProjectPrintSummary> {
  const { data } = await api.get<unknown>(
    `/design-projects/${encodeURIComponent(projectId)}/print-summary`,
    { signal },
  );
  return projectPrintSummarySchema.parse(data);
}

/** Dưới gốc vòng duyệt: duyệt / trả lại làm mới vòng thì tổng hợp cũng mới. */
export function useProjectPrintSummary(projectId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: [...roundKeys.all, "print-summary", projectId ?? ""],
    queryFn: ({ signal }) => getProjectPrintSummary(projectId ?? "", signal),
    ...QUERY_TIMES.detail,
    enabled: enabled && Boolean(projectId),
    retry: false,
  });
}
