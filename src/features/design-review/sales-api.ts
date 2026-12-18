/**
 * Hàng đợi Nhân viên Sale — API layer (BE `DesignSalesReviewController`, nhánh feat/design-print-methods; FE-02 §B6).
 * Parse tại biên. Phạm vi: Sale thấy lượt của khách mình phụ trách hoặc được phân che, Quản lý KD thấy mọi lượt; ngoài
 * phạm vi BE trả 404 như không tồn tại.
 */

import { api } from "@/lib/api/client";

import { designDtoSchema, reviewRoundDtoSchema, reviewRoundPageSchema } from "./schemas";
import { salesForwardDtoSchema } from "./schemas-sales";

import type { PaginatedResponse } from "@/lib/api/query-factory";
import type { RoundListParams } from "./api";
import type { DesignReturnExtras } from "./schemas-return";
import type { Design, ReviewRound, SalesForward } from "./types";

const SALES = "/design-sales-reviews";
const salesById = (id: string) => `${SALES}/${encodeURIComponent(id)}`;

/** Lượt của khách mình, lượt đổi gần nhất trước; `status` WAITING (còn bản chờ Sale) / DECIDED (không còn). */
export async function listSalesReviews(
  params: RoundListParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<ReviewRound>> {
  const { data } = await api.get<unknown>(SALES, {
    params: {
      page: Math.max(0, params.page),
      size: params.size,
      ...(params.status ? { status: params.status } : {}),
    },
    signal,
  });
  return reviewRoundPageSchema.parse(data);
}

export async function getSalesReview(id: string, signal?: AbortSignal): Promise<ReviewRound> {
  const { data } = await api.get<unknown>(salesById(id), { signal });
  return reviewRoundDtoSchema.parse(data);
}

export interface ForwardDesignsInput {
  roundId: string;
  /** Đúng `version` đang hiển thị của từng bản còn chờ Sale (1–20). */
  designs: { id: string; version: number }[];
}

/**
 * Chuyển duyệt kỹ thuật: BE chuyển từng bản trong một bước riêng, bản không chuyển được không chặn bản khác. Chạy lâu
 * (kiểm file từng bản): axios và BFF chờ theo `LONG_RUNNING_ROUTES`.
 */
export async function forwardSalesDesigns({
  roundId,
  designs,
}: ForwardDesignsInput): Promise<SalesForward> {
  const { data } = await api.post<unknown>(`${salesById(roundId)}/forwardings`, { designs });
  return salesForwardDtoSchema.parse(data);
}

export interface ReturnSalesDesignInput extends DesignReturnExtras {
  roundId: string;
  designId: string;
  /** Đúng `version` Sale đang xem. */
  version: number;
  notes: string;
}

/**
 * Sale trả lại một bản cho khách (FE-02 §B6 `ReturnRequest`): ghi chú bắt buộc, lỗi theo mặt in và cách in đề xuất tuỳ
 * chọn. Bản về `DRAFT` — Sale không còn đọc được (BE 404). Khách vừa rút / đã xử lý: 409 `DESIGN_NOT_IN_SALES_REVIEW`.
 */
export async function returnSalesDesign({
  roundId,
  designId,
  version,
  notes,
  issues,
  suggestedPrintMethodCode,
  suggestedPrintLayout,
}: ReturnSalesDesignInput): Promise<Design> {
  const { data } = await api.post<unknown>(
    `${salesById(roundId)}/designs/${encodeURIComponent(designId)}/return`,
    {
      version,
      notes,
      ...(issues.length ? { issues } : {}),
      ...(suggestedPrintMethodCode && suggestedPrintLayout
        ? { suggestedPrintMethodCode, suggestedPrintLayout }
        : {}),
    },
  );
  return designDtoSchema.parse(data);
}
