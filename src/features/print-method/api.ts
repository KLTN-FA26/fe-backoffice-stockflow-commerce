/**
 * Cách in — API layer (BE `PrintMethodController`, nhánh feat/design-print-methods; FE-02 §B1). Parse tại biên. Danh
 * sách không phân trang (theo `sortOrder` rồi `code`). Không xoá cách in, chỉ bật / tắt.
 */

import { api } from "@/lib/api/client";

import {
  printImpactDtoSchema,
  printMethodDtoSchema,
  printMethodListSchema,
  printProductTypeListSchema,
} from "./schemas";

import type { PrintMethodStatus } from "@/constants";
import type { PrintImpact, PrintMethod, PrintProductType } from "./types";

const BASE = "/print-methods";
const byId = (id: string) => `${BASE}/${encodeURIComponent(id)}`;

export interface PrintMethodListParams {
  status?: PrintMethodStatus;
}

export async function listPrintMethods(
  params: PrintMethodListParams = {},
  signal?: AbortSignal,
): Promise<PrintMethod[]> {
  const { data } = await api.get<unknown>(BASE, {
    params: params.status ? { status: params.status } : {},
    signal,
  });
  return printMethodListSchema.parse(data);
}

export async function getPrintMethod(id: string, signal?: AbortSignal): Promise<PrintMethod> {
  const { data } = await api.get<unknown>(byId(id), { signal });
  return printMethodDtoSchema.parse(data);
}

/** Tạo (201): cách in mới ở `ACTIVE`, kèm ma trận nếu gửi `cells`. */
export async function createPrintMethod(body: Record<string, unknown>): Promise<PrintMethod> {
  const { data } = await api.post<unknown>(BASE, body);
  return printMethodDtoSchema.parse(data);
}

/** Lưu một lần: đặc tả và (nếu gửi `cells`) cả ma trận. `version` cũ → 409 `OPTIMISTIC_LOCK`. */
export async function updatePrintMethod({
  id,
  body,
}: {
  id: string;
  body: Record<string, unknown>;
}): Promise<PrintMethod> {
  const { data } = await api.put<unknown>(byId(id), body);
  return printMethodDtoSchema.parse(data);
}

export interface PrintMethodStatusInput {
  id: string;
  activate: boolean;
  version: number;
  note?: string;
}

/** Bật / tắt (`PrintVersionRequest`). Tắt không bao giờ bị từ chối vì đang dùng. */
export async function setPrintMethodStatus({
  id,
  activate,
  version,
  note,
}: PrintMethodStatusInput): Promise<PrintMethod> {
  const { data } = await api.post<unknown>(`${byId(id)}/${activate ? "activation" : "deactivation"}`, {
    version,
    ...(note ? { note } : {}),
  });
  return printMethodDtoSchema.parse(data);
}

/** Loại sản phẩm in (hàng của ma trận) — FE-02 §B2 `GET /print-product-types?status=`. */
export async function listPrintProductTypes(signal?: AbortSignal): Promise<PrintProductType[]> {
  const { data } = await api.get<unknown>("/print-product-types", { signal });
  return printProductTypeListSchema.parse(data);
}

/** Xem trước tác động của một lần lưu, cùng thân với PUT; không ghi (FE-02 §B1 `/impact`). */
export async function previewPrintMethodImpact({
  id,
  body,
}: {
  id: string;
  body: Record<string, unknown>;
}): Promise<PrintImpact> {
  const { data } = await api.post<unknown>(`${byId(id)}/impact`, body);
  return printImpactDtoSchema.parse(data);
}
