/**
 * Chất liệu in — dữ liệu, không viết cứng (chủ sản phẩm chốt 2026-12-20; BE `PrintMaterialController`,
 * `GET /print-materials`). Mã chất liệu là tên vật liệu lưới in trong file 3D (`stock:<mã>`); `tone` quyết định hai
 * luật phụ thuộc chất liệu (trắng trên nền trắng không tính mực; nền sẫm cảnh báo màu nhạt). Đặt ở `lib/` vì cả trang
 * cách in (`features/print-method`) lẫn đọc file 3D của cấu hình in (`features/product-design`) cần, mà feature không
 * import chéo nhau.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { PRINT_SHAPE_LABELS } from "@/constants";
import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";

export const printMaterialSchema = z.object({
  id: z.string(),
  code: z.string(),
  shape: z.string(),
  name: z.string(),
  tone: z.string(),
  customerNote: z.string().nullish(),
  sortOrder: z.number(),
  status: z.string(),
  version: z.number(),
  templateCount: z.number(),
  typeCodes: z.array(z.string()),
});
export type PrintMaterial = z.infer<typeof printMaterialSchema>;

export const printMaterialKeys = {
  all: ["print-materials"] as const,
};

export async function fetchPrintMaterials(signal?: AbortSignal): Promise<PrintMaterial[]> {
  const { data } = await api.get<unknown>("/print-materials", { signal });
  return z.array(printMaterialSchema).parse(data);
}

/** Mọi chất liệu (đang dùng và ngừng), theo thứ tự hiển thị của BE. */
export function usePrintMaterials(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: printMaterialKeys.all,
    queryFn: ({ signal }) => fetchPrintMaterials(signal),
    ...QUERY_TIMES.list,
    enabled: options?.enabled !== false,
  });
}

/**
 * Khoá của một chất liệu: mã chỉ riêng trong một hình dạng (`kraft-white` có cả cho túi lẫn cho hộp, BE
 * `uk_print_materials_code_shape`), nên tra bằng mã không thôi có thể ra nhầm chất liệu.
 */
export const materialKey = (shape: string, code: string) => `${shape}:${code}`;

/** Mã kèm hình dạng cho người đọc ("kraft-white · Hộp"): chỉ có mã thì không biết là giấy của túi hay bìa của hộp. */
export const materialTitle = (code: string, shape: string | null) =>
  shape ? `${code} · ${PRINT_SHAPE_LABELS[shape] ?? shape}` : code;

/** Tên chất liệu của một hình dạng; chưa có trong danh sách (chưa tải / thiếu quyền) thì hiện chính mã. */
export function materialLabel(
  materials: readonly PrintMaterial[] | undefined,
  shape: string | null | undefined,
  code: string,
): string {
  return materials?.find((m) => m.shape === shape && m.code === code)?.name ?? code;
}

/** Bản đồ `materialKey` → tên, cho nơi cần tra nhiều lần (bảng, bộ lọc). */
export function materialLabels(
  materials: readonly PrintMaterial[] | undefined,
): Record<string, string> {
  return Object.fromEntries((materials ?? []).map((m) => [materialKey(m.shape, m.code), m.name]));
}

/** Mã chất liệu đang dùng của từng hình dạng: file 3D mới chỉ được mang các mã này. */
export function activeMaterialCodes(
  materials: readonly PrintMaterial[] | undefined,
): { cup: string[]; bag: string[]; box: string[] } | null {
  if (!materials) return null;
  const codesOf = (shape: string) =>
    materials.filter((m) => m.status === "ACTIVE" && m.shape === shape).map((m) => m.code);
  return { cup: codesOf("CUP"), bag: codesOf("BAG"), box: codesOf("BOX") };
}
