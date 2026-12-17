/**
 * Tiến độ một yêu cầu báo giá — DTO BE `QuoteRequestProgressResponse.Staff` (`GET /design-project-quote-requests/{id}/
 * progress`, kế hoạch báo giá 8.1). Jackson `non_null`: trường null bị bỏ → `.nullish()`. Vai trò người giữ và trạng thái
 * báo giá là chuỗi: mã lạ hiện nhãn dự phòng, không làm hỏng cả màn.
 */

import { z } from "zod";

import { QUOTE_REQUEST_PROGRESS_STATES, QUOTE_REQUEST_PROGRESS_STEPS } from "./pending-shared";

/** BE `StaffHolder`: vai trò luôn có; tên chỉ có ở bước của Sale khi khách có Sale phụ trách. */
export const quoteRequestProgressHolderSchema = z.object({
  role: z.string(),
  userName: z.string().nullish(),
});

/** BE `StaffStep`. */
export const quoteRequestProgressStepSchema = z.object({
  key: z.enum(QUOTE_REQUEST_PROGRESS_STEPS),
  state: z.enum(QUOTE_REQUEST_PROGRESS_STATES),
  holder: quoteRequestProgressHolderSchema,
  /** Chỉ có ở bước CURRENT. */
  since: z.string().nullish(),
  overdue: z.boolean(),
  /** Thiết kế đã qua bước / tổng thiết kế — chỉ ở ba bước theo thiết kế. */
  done: z.number().int().nullish(),
  total: z.number().int().nullish(),
  /** ACCEPTED | CHANGES_REQUESTED, ở bước trả lời khi khách đã trả lời. */
  outcome: z.string().nullish(),
});

/** BE `QuoteRequestProgressResponse.Staff`. */
export const quoteRequestProgressSchema = z.object({
  requestId: z.string(),
  requestStatus: z.string(),
  quoteId: z.string().nullish(),
  quoteNumber: z.string().nullish(),
  quoteStatus: z.string().nullish(),
  steps: z.array(quoteRequestProgressStepSchema),
});

export type QuoteRequestProgress = z.infer<typeof quoteRequestProgressSchema>;
export type QuoteRequestProgressStep = z.infer<typeof quoteRequestProgressStepSchema>;
