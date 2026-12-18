/**
 * Báo giá theo thùng — API layer (BE `QuoteController`; HOP-DONG-API 2026-12-18 §6: a quote is drawn from a costed
 * pricing request, never created by hand). Parse tại biên.
 * Mọi lệnh ghi gửi `version` đang hiển thị → BE 409 OPTIMISTIC_LOCK nếu đã cũ (plan WF-02 §1.4).
 */

import { z } from "zod";

import { QUOTE_PROJECT_PARAMS } from "@/constants/labels-quote-project";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { toQuoteBody } from "./form-body";
import { drawQuoteBodySchema, rebaseQuoteBodySchema } from "./quote-deal-schemas";
import {
  customerSkuListDtoSchema,
  quoteCreditPositionSchema,
  quoteDtoSchema,
  quotePageDtoSchema,
  quoteStatusCountsDtoSchema,
} from "./schemas";

import type { QuoteApiStatus } from "@/constants";
import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type {
  CustomerSku,
  Quote,
  QuoteCreditPosition,
  QuoteFormOutput,
  QuoteRow,
  QuoteStatusCounts,
} from "./types";

const QUOTES = "/quotes";
const byId = (id: string) => `${QUOTES}/${encodeURIComponent(id)}`;

export interface ListQuoteParams extends ListQueryParams {
  page?: number;
  size?: number;
  search?: string;
  status?: QuoteApiStatus[];
  customerId?: string;
  /** `createdAt|validUntil|quoteNumber|status[,asc|desc]`. */
  sort?: string;
  /** 14 BR-10: `PENDING` = chỉ nháp đang chờ duyệt giá (hàng chờ của Quản lý kinh doanh). */
  priceReview?: "PENDING";
  /** Q-1: chỉ khách người gọi đang phụ trách / lo thay hôm nay (BE `SalesReach.responsible()`). */
  responsibleToMe?: boolean;
  /** Q-1: hạn hiệu lực ≤ ngày này (ISO yyyy-MM-dd) — hàng "sắp hết hạn" của "Việc của bạn". */
  validUntilTo?: string;
  /** Flow audit 2026-12-03 §2: chỉ báo giá của dự án này. */
  projectId?: string;
  /** Chỉ báo giá cũ, lập trước khi báo giá có dự án. */
  legacy?: boolean;
}

/** Tham số lọc dùng chung của danh sách và số đếm theo trạng thái (cùng tên tham số BE). */
function appendScope(query: URLSearchParams, params: QuoteStatusCountParams) {
  if (params.search?.trim()) query.set("search", params.search.trim());
  for (const status of params.status ?? []) query.append("status", status);
  if (params.customerId) query.set("customerId", params.customerId);
  if (params.priceReview) query.set("priceReview", params.priceReview);
  if (params.responsibleToMe) query.set("responsibleToMe", "true");
  if (params.validUntilTo) query.set("validUntilTo", params.validUntilTo);
  if (params.projectId) query.set(QUOTE_PROJECT_PARAMS.projectId, params.projectId);
  if (params.legacy) query.set(QUOTE_PROJECT_PARAMS.legacy, "true");
}

export async function listQuotes(
  params: ListQuoteParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<QuoteRow>> {
  // Trang 0-based trên dây (PageResponse BE).
  const query = new URLSearchParams({
    page: String(Math.max(0, params.page ?? 0)),
    size: String(params.size ?? 15),
  });
  appendScope(query, params);
  if (params.sort) query.set("sort", params.sort);
  const { data } = await api.get<unknown>(QUOTES, { params: query, signal });
  return quotePageDtoSchema.parse(data);
}

/** Bộ lọc của số đếm theo trạng thái — cùng tên tham số với danh sách (không có trang / sắp xếp). */
export type QuoteStatusCountParams = Pick<
  ListQuoteParams,
  | "search"
  | "status"
  | "customerId"
  | "priceReview"
  | "responsibleToMe"
  | "validUntilTo"
  | "projectId"
  | "legacy"
>;

/**
 * `GET /quotes/status-counts` (audit bo-06): số báo giá theo trạng thái, tổng và số nháp chờ duyệt giá, cùng bộ lọc và
 * phạm vi với danh sách. `null` = không có số (400 / 404: BE chưa có endpoint — PR #497 chưa vào; 403) → tab không số.
 */
export async function getQuoteStatusCounts(
  params: QuoteStatusCountParams,
  signal?: AbortSignal,
): Promise<QuoteStatusCounts | null> {
  const query = new URLSearchParams();
  appendScope(query, params);
  try {
    const { data } = await api.get<unknown>(`${QUOTES}/status-counts`, { params: query, signal });
    return quoteStatusCountsDtoSchema.parse(data);
  } catch (error) {
    if (error instanceof ApiError && [400, 403, 404].includes(error.status)) return null;
    throw error;
  }
}

export async function getQuote(id: string, signal?: AbortSignal): Promise<Quote> {
  const { data } = await api.get<unknown>(byId(id), { signal });
  return quoteDtoSchema.parse(data);
}

/** `GET /quotes/{id}/document` — PDF báo giá. */
export async function getQuotePdf(id: string): Promise<Blob> {
  const { data } = await api.get<Blob>(`${byId(id)}/document`, {
    responseType: "blob",
    headers: { Accept: "application/pdf, application/json" },
  });
  return data;
}

/**
 * `POST /pricing-requests/{id}/quote` (HOP-DONG-API 2026-12-18 §6.1): draws the DRAFT quote from a COSTED pricing request,
 * each line at its suggested price. Idempotent: a second press answers the same quote.
 */
export async function drawQuote(input: {
  pricingRequestId: string;
  validUntil?: string;
}): Promise<Quote> {
  const { data } = await api.post<unknown>(
    `/pricing-requests/${encodeURIComponent(input.pricingRequestId)}/quote`,
    drawQuoteBodySchema.parse(input.validUntil ? { validUntil: input.validUntil } : {}),
  );
  return quoteDtoSchema.parse(data);
}

/**
 * `POST /quotes/{id}/pricing-request` (§6.3): a DRAFT takes a newer COSTED revision of its own request (after "changes
 * requested" or an absorbed merge ask); prices of SKUs still on it are kept.
 */
export async function rebaseQuote(input: {
  id: string;
  version: number;
  pricingRequestId: string;
}): Promise<Quote> {
  const { data } = await api.post<unknown>(
    `${byId(input.id)}/pricing-request`,
    rebaseQuoteBodySchema.parse({
      version: input.version,
      pricingRequestId: input.pricingRequestId,
    }),
  );
  return quoteDtoSchema.parse(data);
}

export async function updateQuote(input: {
  id: string;
  version: number;
  values: QuoteFormOutput;
}): Promise<Quote> {
  const { data } = await api.put<unknown>(byId(input.id), {
    version: input.version,
    ...toQuoteBody(input.values),
  });
  return quoteDtoSchema.parse(data);
}

export interface QuoteActionInput {
  id: string;
  version: number;
}

async function action(id: string, path: string, body: object): Promise<Quote> {
  const { data } = await api.post<unknown>(`${byId(id)}/${path}`, body);
  return quoteDtoSchema.parse(data);
}

/**
 * DRAFT → SENT; hoặc (14 BR-10) báo giá ở lại `DRAFT` với `priceReviewPending: true` khi có bậc giá thấp hơn giá tham
 * chiếu quá ngưỡng hoặc không có giá tham chiếu — màn hình đọc response để biết đã gửi khách hay gửi duyệt.
 */
export const sendQuote = ({ id, version }: QuoteActionInput) => action(id, "sending", { version });
export const reviseQuote = ({ id, version }: QuoteActionInput) =>
  action(id, "revision", { version });
/**
 * Flow audit 2026-12-03 §3.3: Sale thu hồi báo giá đã gửi (SENT → DRAFT, bản mới) kèm lý do khách đọc được; quá hạn hiệu
 * lực thì BE 409 QUOTE_EXPIRED.
 */
export const withdrawQuote = ({ id, version, reason }: QuoteActionInput & { reason: string }) =>
  action(id, "withdrawal", { version, reason: reason.trim() });
export const cancelQuote = ({ id, version, reason }: QuoteActionInput & { reason: string }) =>
  action(id, "cancellation", { version, reason });
/** ACCEPTED → CONVERTED + đơn DRAFT; gọi lại trả cùng đơn (BE idempotent). */
export const convertQuote = ({
  id,
  version,
  shippingAddressId,
  billingAddressId,
}: QuoteActionInput & { shippingAddressId?: string; billingAddressId?: string }) =>
  action(id, "conversion", {
    version,
    ...(shippingAddressId ? { shippingAddressId } : {}),
    ...(billingAddressId ? { billingAddressId } : {}),
  });

/** SKU riêng của khách (`product-variants:READ`). */
export async function listCustomerSkus(
  customerId: string,
  signal?: AbortSignal,
): Promise<CustomerSku[]> {
  const { data } = await api.get<unknown>("/customer-skus", { params: { customerId }, signal });
  return customerSkuListDtoSchema.parse(data);
}

const conversationRefSchema = z.object({ items: z.array(z.object({ id: z.string() })) });

/**
 * BO-UX-19: the chat conversation where the customer answers this quote — the one about the quote
 * (`contextKind=QUOTE`), else the customer's latest open one (BE `GET /chat/conversations`, `chat-conversations:READ`).
 * `null` when the customer has none.
 */
export async function findQuoteConversationId(
  quote: Pick<Quote, "id" | "customerId">,
  signal?: AbortSignal,
): Promise<string | null> {
  const first = async (params: Record<string, string>) => {
    const { data } = await api.get<unknown>("/chat/conversations", {
      params: { ...params, size: "1" },
      signal,
    });
    return conversationRefSchema.parse(data).items[0]?.id ?? null;
  };
  return (
    (await first({ contextKind: "QUOTE", contextId: quote.id })) ??
    (await first({ customerId: quote.customerId }))
  );
}

/**
 * Hạn mức và dư nợ của khách (`GET /orders/credit-position/{customerId}`, BE `CreditHoldController#position`,
 * `customer-credit-profiles:READ` — Sales có) cho khung tóm tắt của form báo giá: Sale thấy trước khi gửi khách đã dùng
 * bao nhiêu hạn mức, còn khoản quá hạn không.
 */
export async function getCustomerCreditPosition(
  customerId: string,
  signal?: AbortSignal,
): Promise<QuoteCreditPosition> {
  const { data } = await api.get<unknown>(
    `/orders/credit-position/${encodeURIComponent(customerId)}`,
    { signal },
  );
  return quoteCreditPositionSchema.parse(data);
}
