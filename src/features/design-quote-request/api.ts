/**
 * Yêu cầu báo giá thiết kế — API layer (BE `DesignProjectQuoteRequestController`). Chỉ còn yêu cầu theo dự án (BE PR
 * #560): endpoint của yêu cầu từng bản trả 404. Quyền READ / UPDATE: `design-quote-requests` (mã giữ nguyên). Danh sách
 * mới nhất trước. Parse tại biên.
 */

import { api } from "@/lib/api/client";

import { createdQuoteSchema, designPreviewSchema, projectQuoteRequestPageSchema } from "./schemas";

import type { PaginatedResponse } from "@/lib/api/query-factory";
import type { CreatedQuote, DesignPreview, ProjectQuoteRequest, QuoteRequestStatus } from "./types";

const PROJECT_REQUESTS = "/design-project-quote-requests";
const byId = (id: string) => `${PROJECT_REQUESTS}/${encodeURIComponent(id)}`;

export interface ProjectQuoteRequestParams {
  customerId?: string;
  /** Trống = mọi trạng thái (BE-3). */
  status?: QuoteRequestStatus;
  /** Q-4: chỉ khách người gọi đang phụ trách / lo thay hôm nay. */
  responsibleToMe?: boolean;
  /** Q-4: đủ bản duyệt (`true`) / chưa (`false`). Trống = mọi yêu cầu. */
  ready?: boolean;
  /** Flow audit 2026-12-03 §3: chỉ yêu cầu của dự án này. */
  projectId?: string;
  /** Trang 0-based trên dây. */
  page: number;
  size: number;
}

export async function listProjectQuoteRequests(
  params: ProjectQuoteRequestParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<ProjectQuoteRequest>> {
  const { data } = await api.get<unknown>(PROJECT_REQUESTS, {
    params: {
      page: Math.max(0, params.page),
      size: params.size,
      ...(params.customerId ? { customerId: params.customerId } : {}),
      ...(params.status ? { status: params.status } : {}),
      ...(params.responsibleToMe ? { responsibleToMe: true } : {}),
      ...(params.ready === undefined ? {} : { ready: params.ready }),
      ...(params.projectId ? { projectId: params.projectId } : {}),
    },
    signal,
  });
  return projectQuoteRequestPageSchema.parse(data);
}

/** Ảnh xem trước của một thiết kế con (BE `GET /designs/{id}`). */
export async function getDesignPreview(id: string, signal?: AbortSignal): Promise<DesignPreview> {
  const { data } = await api.get<unknown>(`/designs/${encodeURIComponent(id)}`, { signal });
  return designPreviewSchema.parse(data);
}

/** Đóng không báo giá kèm lý do khách đọc được (BE #451: `{reason}` bắt buộc, 1–1000 ký tự; thiếu → 400). */
export async function closeProjectQuoteRequest(id: string, reason: string): Promise<void> {
  await api.post(`${byId(id)}/closure`, { reason: reason.trim() });
}

/**
 * Lập báo giá nháp từ yêu cầu (BE `…/quote`, không body), chỉ khi `approvedCount == lineCount`: 201 lần đầu, 200 khi đã
 * có — cùng một báo giá. BE tự đóng yêu cầu. Chỉ cần `id` và `status` để chọn màn mở; phần còn lại của báo giá do màn đó
 * tải lại.
 */
export async function createQuoteFromProjectRequest(id: string): Promise<CreatedQuote> {
  const { data } = await api.post<unknown>(`${byId(id)}/quote`);
  return createdQuoteSchema.parse(data);
}
