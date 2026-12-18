/**
 * Yêu cầu báo giá thiết kế — chỉ còn yêu cầu theo dự án (BE PR #560, `DesignProjectQuoteRequestResponse`; yêu cầu từng
 * bản đã bỏ, endpoint cũ trả 404). Jackson `non_null` → trường null bị bỏ → `omittedOrNull`.
 */

import { z } from "zod";

import { DESIGN_STATUSES, QUOTE_ALREADY_ON_PLACES } from "@/constants";
import { QUOTE_MERGE_STATES } from "@/constants/quote-amendments";

import { bePageSchema } from "@/lib/api/page-schema";
import { omittedOrNull } from "@/lib/validation/primitives";

export const QUOTE_REQUEST_STATUSES = ["OPEN", "CLOSED"] as const;
const requestStatusSchema = z.enum(QUOTE_REQUEST_STATUSES);

/**
 * Flow audit 2026-12-03 §3 (BE `Line.AlreadyOn`): nơi khác thiết kế này đang được báo / đặt — yêu cầu khác, báo giá đang
 * làm, đơn chưa ký (SUPPLEMENT), hợp đồng đã ký. `where` lạ thì bỏ dòng đó (đọc lỏng, không làm hỏng cả yêu cầu).
 */
const alreadyOnSchema = z.object({
  where: z.string(),
  requestId: omittedOrNull(z.string()),
  quoteId: omittedOrNull(z.string()),
  number: omittedOrNull(z.string()),
  cartons: z.number().int(),
});
const isPlace = (where: string): where is (typeof QUOTE_ALREADY_ON_PLACES)[number] =>
  (QUOTE_ALREADY_ON_PLACES as readonly string[]).includes(where);

export const projectQuoteRequestLineSchema = z.object({
  designId: z.string(),
  designName: z.string(),
  /** DRAFT = trả lại (kèm `returnReason`), SALES_REVIEW, PENDING_REVIEW, APPROVED hoặc ARCHIVED (BE #451, BR-25.2). */
  designStatus: z.enum(DESIGN_STATUSES),
  customerSku: omittedOrNull(z.string()),
  cartons: z.number().int(),
  returnReason: omittedOrNull(z.string()),
  alreadyOn: z
    .array(alreadyOnSchema)
    .nullish()
    .transform((items) =>
      (items ?? []).flatMap((item) =>
        isPlace(item.where) ? [{ ...item, where: item.where }] : [],
      ),
    ),
});

/**
 * Flow audit 2026-12-03 §4 (BE `DesignProjectQuoteRequestResponse.Merge`): yêu cầu này là yêu cầu gộp vào một báo giá —
 * null với yêu cầu thường. Trạng thái lạ → bỏ cả phần gộp (đọc lỏng).
 */
const mergeSchema = z
  .object({
    quoteId: omittedOrNull(z.string()),
    quoteNumber: omittedOrNull(z.string()),
    state: z.string(),
    mergedIntoQuoteId: omittedOrNull(z.string()),
    mergedIntoQuoteNumber: omittedOrNull(z.string()),
    declineReason: omittedOrNull(z.string()),
    decidedAt: omittedOrNull(z.string()),
  })
  .nullish()
  .transform((merge) =>
    merge && (QUOTE_MERGE_STATES as readonly string[]).includes(merge.state)
      ? { ...merge, state: merge.state as (typeof QUOTE_MERGE_STATES)[number] }
      : null,
  );

export const projectQuoteRequestDtoSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  projectName: z.string(),
  customerId: z.string(),
  customerName: omittedOrNull(z.string()),
  desiredDeliveryDate: omittedOrNull(z.string()),
  /** Kế hoạch 2 §C: các ngày khách muốn giao (tăng dần); vắng khi khách không chọn. */
  desiredDeliveryDates: z
    .array(z.string())
    .nullish()
    .transform((dates) => dates ?? []),
  requestedBy: z.string(),
  requestedAt: z.string(),
  status: requestStatusSchema,
  closedAt: omittedOrNull(z.string()),
  closedBy: omittedOrNull(z.string()),
  /**
   * Yêu cầu đóng thế nào: `QUOTED` (đã lập báo giá, kèm số báo giá) hay `CLOSED_BY_STAFF` (Sale đóng kèm lý do); vắng
   * khi khách bỏ hết dòng hoặc mọi thiết kế đã bị xoá. Đọc lỏng — giá trị lạ / vắng → null, màn hình chỉ hiện "Đã đóng".
   */
  closedOutcome: z
    .string()
    .nullish()
    .transform((value) => (value === "QUOTED" || value === "CLOSED_BY_STAFF" ? value : null)),
  quoteId: omittedOrNull(z.string()),
  quoteNumber: omittedOrNull(z.string()),
  lines: z.array(projectQuoteRequestLineSchema).default([]),
  /** Lý do Sale ghi khi đóng không báo giá (BE #451: bắt buộc khi đóng); khách đọc được. */
  closeReason: omittedOrNull(z.string()),
  /** Sale lập báo giá khi `approvedCount` = `lineCount` (BR-25.2). Vắng ở BE cũ → tính từ `lines`. */
  approvedCount: z.number().int().optional(),
  lineCount: z.number().int().optional(),
  /** Flow audit 2026-12-03 §3: một yêu cầu mở cho mỗi (dự án, địa chỉ giao); nhãn một dòng đọc từ sổ địa chỉ hiện tại. */
  deliveryAddressId: omittedOrNull(z.string()),
  deliveryAddressLabel: omittedOrNull(z.string()),
  merge: mergeSchema,
});
export const projectQuoteRequestPageSchema = bePageSchema(projectQuoteRequestDtoSchema);

/**
 * Phần của `GET /designs/{id}` (BE `DesignDraftResponse`) mà trang chi tiết yêu cầu dự án cần: ảnh xem trước của từng
 * thiết kế con. Link ký có hạn — hết hạn thì tải lại.
 */
export const designPreviewSchema = z.object({
  id: z.string(),
  name: z.string(),
  previewUrl: omittedOrNull(z.string()),
});

/**
 * Báo giá BE trả sau `…/quote` (cùng dạng `GET /quotes/{id}`); chỉ `id` và `status` cần ở đây. 200 = yêu cầu đã được trả
 * lời trước đó (ở đây hoặc trong chat) → báo giá có thể không còn nháp.
 */
// `status` stays a plain string: the BE has already drawn the quote and closed the request, so a status this screen
// does not know yet must not fail the parse (it opens the detail page; only "DRAFT" opens the editor).
export const createdQuoteSchema = z.object({ id: z.string(), status: z.string() });
