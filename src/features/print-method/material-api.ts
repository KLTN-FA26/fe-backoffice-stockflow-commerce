/**
 * Chất liệu in — ghi (BE `PrintMaterialController`, chốt 2026-12-20). Đọc danh sách ở `lib/references/print-materials`
 * (cả trang cấu hình in của quy cách cũng cần). Không xoá, chỉ ngừng / dùng lại; `version` cũ → 409 `OPTIMISTIC_LOCK`.
 */

import { api } from "@/lib/api/client";
import { printMaterialSchema, type PrintMaterial } from "@/lib/references/print-materials";

const MATERIALS = "/print-materials";
const materialById = (id: string) => `${MATERIALS}/${encodeURIComponent(id)}`;

export async function createMaterial(body: Record<string, unknown>): Promise<PrintMaterial> {
  const { data } = await api.post<unknown>(MATERIALS, body);
  return printMaterialSchema.parse(data);
}

export async function updateMaterial({
  id,
  body,
}: {
  id: string;
  body: Record<string, unknown>;
}): Promise<PrintMaterial> {
  const { data } = await api.put<unknown>(materialById(id), body);
  return printMaterialSchema.parse(data);
}

export async function setMaterialStatus({
  id,
  activate,
  version,
}: {
  id: string;
  activate: boolean;
  version: number;
}): Promise<PrintMaterial> {
  const { data } = await api.post<unknown>(
    `${materialById(id)}/${activate ? "activation" : "deactivation"}`,
    {
      version,
    },
  );
  return printMaterialSchema.parse(data);
}
