/**
 * Hồ sơ in của một dòng đơn sản xuất (FE-02 §B11 `GET /production-orders/{id}/lines/{lineId}/dossier`, quyền
 * `production-dispatch:READ`): thông tin in + mực, file kèm link tải sống vài phút, cam kết quyền hình ảnh, file đáng lẽ
 * có mà kho không còn. File thiếu không làm hỏng cả hồ sơ. Parse tại biên.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api/client";

import { productionOrderKeys } from "./queries";

const nullable = <T extends z.ZodType>(schema: T) =>
  schema.nullish().transform((value) => value ?? null);

export const dossierSchema = z.object({
  productionOrderId: z.string(),
  productionOrderCode: z.string(),
  lineId: z.string(),
  sku: z.string(),
  print: nullable(
    z.object({
      methodCode: z.string(),
      methodName: z.string(),
      layout: z.string(),
      modelKind: z.string().nullish(),
      colourCount: z.number().int(),
      plateCount: z.number().int(),
      overLimitReason: z.string().nullish(),
      inks: z
        .array(
          z.object({
            hex: z.string(),
            name: z.string().nullish(),
            ref: z.string().nullish(),
            white: z.boolean().nullish(),
            spot: z.boolean().nullish(),
            special: z.boolean().nullish(),
          }),
        )
        .nullish()
        .transform((inks) => inks ?? []),
    }),
  ),
  files: z
    .array(
      z.object({
        kind: z.string(),
        name: z.string(),
        contentType: z.string().nullish(),
        sizeBytes: z.number().nullish(),
        url: z.string(),
        expiresAt: z.string().nullish(),
      }),
    )
    .nullish()
    .transform((files) => files ?? []),
  imageRights: nullable(
    z.object({
      terms: z.string(),
      confirmedBy: z.string().nullish(),
      confirmedByName: z.string().nullish(),
      confirmedAt: z.string(),
    }),
  ),
  missing: z
    .array(z.object({ kind: z.string(), name: z.string().nullish(), reason: z.string() }))
    .nullish()
    .transform((missing) => missing ?? []),
});
export type Dossier = z.infer<typeof dossierSchema>;

export async function getDossier(
  orderId: string,
  lineId: string,
  signal?: AbortSignal,
): Promise<Dossier> {
  const { data } = await api.get<unknown>(
    `/production-orders/${encodeURIComponent(orderId)}/lines/${encodeURIComponent(lineId)}/dossier`,
    { signal },
  );
  return dossierSchema.parse(data);
}

/** Không cache lâu: link tải hết hạn sau vài phút → mỗi lần mở / tải đều đọc lại. */
export function useDossier(orderId: string, lineId: string | null) {
  return useQuery({
    queryKey: [...productionOrderKeys.detail(orderId), "dossier", lineId ?? ""],
    queryFn: ({ signal }) => getDossier(orderId, lineId ?? "", signal),
    enabled: Boolean(lineId),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}
