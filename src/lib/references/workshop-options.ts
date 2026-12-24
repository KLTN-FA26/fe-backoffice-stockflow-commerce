/**
 * Danh bạ xưởng in cho module khác (Đơn sản xuất, lịch sản xuất, bộ khuôn) — tra xưởng theo id và liệt kê xưởng đang dùng.
 * Đặt ở `lib/` để không import `features/workshop` (feature-architecture). Key dưới root `workshops` nên thêm / sửa /
 * ngừng dùng ở màn Xưởng in làm mới luôn. BE `GET /workshops` (workshops:READ): mảng, theo mã kho rồi mã xưởng.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { SHARED_QUERY_ROOTS, WORKSHOP_STATUSES } from "@/constants";
import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";

const workshopRefSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  warehouseId: z.string(),
  warehouseCode: z.string().nullish(),
  warehouseName: z.string().nullish(),
  status: z.enum(WORKSHOP_STATUSES),
  /** Cách in xưởng khai; rỗng = không in được gì (ADR-0023). */
  printMethods: z
    .array(z.object({ code: z.string(), name: z.string() }))
    .nullish()
    .transform((methods) => methods ?? []),
});

export type WorkshopRef = z.infer<typeof workshopRefSchema>;

export const workshopRefKeys = {
  directory: [SHARED_QUERY_ROOTS.workshops, "directory"] as const,
};

/** Mọi xưởng (mọi trạng thái) — đơn và khuôn cũ có thể trỏ tới xưởng đã ngừng dùng. Danh mục nhỏ, BE trả một lần. */
export async function fetchWorkshopDirectory(signal?: AbortSignal): Promise<WorkshopRef[]> {
  const { data } = await api.get<unknown>("/workshops", { signal });
  return z.array(workshopRefSchema).parse(data);
}

/** Tên xưởng chỉ duy nhất trong một kho → kèm mã kho khi danh sách có xưởng của nhiều kho. */
export const workshopWithWarehouse = (
  workshop: Pick<WorkshopRef, "name" | "warehouseCode">,
): string =>
  workshop.warehouseCode ? `${workshop.name} · ${workshop.warehouseCode}` : workshop.name;

/** `enabled` = có `workshops:READ` (thiếu quyền thì không gọi để nhận 403). */
export function useWorkshopDirectory(enabled = true) {
  const query = useQuery({
    queryKey: workshopRefKeys.directory,
    queryFn: ({ signal }) => fetchWorkshopDirectory(signal),
    enabled,
    ...QUERY_TIMES.master,
  });
  const items = query.data ?? [];
  const index = new Map(items.map((workshop) => [workshop.id, workshop]));
  return {
    query,
    items,
    /** Chỉ xưởng ACTIVE nhận đơn mới và nhận khuôn (BE 409 WORKSHOP_INACTIVE). */
    active: items.filter((workshop) => workshop.status === "ACTIVE"),
    byId: (id: string | null | undefined) => (id ? index.get(id) : undefined),
  };
}
