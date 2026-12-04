/**
 * Báo giá theo dự án (flow audit 2026-12-03 §2, §5; BE `QuoteResponse` / `QuoteRowResponse`): dự án của báo giá, nhãn báo
 * giá cũ (`noProject`), và báo giá Sale đang sửa sau khi khách yêu cầu sửa hoặc Sale thu hồi (`revising`,
 * `revisionCause`, `revisionNote`). Jackson `non_null` → trường null bị bỏ; BE cũ chưa có thì mặc định "không dự án".
 */

import { z } from "zod";

import { QUOTE_REVISION_CAUSES } from "@/constants/statuses";

import { omittedOrNull } from "@/lib/validation/primitives";

import { quoteAmendmentFields } from "./quote-amendment-schemas";

/** Đọc lỏng: nguyên nhân lạ (BE thêm sau) → null, màn hình không vẽ dải thông báo thay vì vỡ trang. */
const revisionCauseSchema = z
  .string()
  .nullish()
  .transform((value) =>
    (QUOTE_REVISION_CAUSES as readonly string[]).includes(value ?? "")
      ? (value as (typeof QUOTE_REVISION_CAUSES)[number])
      : null,
  );

/** Phần dự án của dòng danh sách (`QuoteRowResponse`). */
export const quoteRowProjectFields = {
  projectId: omittedOrNull(z.string()),
  projectName: omittedOrNull(z.string()),
  /** Báo giá cũ, lập trước khi báo giá có dự án. */
  noProject: z.boolean().default(false),
};

/** Phần dự án và bản sửa của báo giá (`QuoteResponse`). */
export const quoteProjectFields = {
  ...quoteRowProjectFields,
  /** Khách đã được gửi báo giá này và Sale đang sửa: khách đọc bản đã gửi. */
  revising: z.boolean().default(false),
  revisionCause: revisionCauseSchema,
  /** Lý do Sale ghi khi thu hồi (SALES_WITHDRAWN), khách đọc được. */
  revisionNote: omittedOrNull(z.string()),
  /** Yêu cầu gộp đang chờ và phần báo giá bổ sung (flow audit 2026-12-03 §4, §6). */
  ...quoteAmendmentFields,
};
