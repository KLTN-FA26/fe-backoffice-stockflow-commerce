/**
 * Bước Nhân viên Sale xem trước — BE nhánh feat/design-print-methods (`DesignSalesReviewController.ForwardResponse`),
 * FE-02 §B6. Lượt dùng chung `DesignReviewRoundResponse` với Điều phối (`reviewRoundDtoSchema`).
 */

import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

import { reviewRoundDtoSchema } from "./schemas";

/** Kết quả chuyển của từng bản: `FORWARDED` sang `PENDING_REVIEW`; `NOT_FORWARDED` kèm mã lỗi; `SKIPPED` không còn chờ Sale. */
export const SALES_FORWARD_OUTCOMES = ["FORWARDED", "NOT_FORWARDED", "SKIPPED"] as const;

/** `POST /design-sales-reviews/{id}/forwardings` → `{ outcomes[], round }`. Bản lỗi không chặn bản khác. */
export const salesForwardDtoSchema = z.object({
  outcomes: z.array(
    z.object({
      designId: z.string(),
      outcome: z.enum(SALES_FORWARD_OUTCOMES),
      errorCode: omittedOrNull(z.string()),
      message: omittedOrNull(z.string()),
    }),
  ),
  round: reviewRoundDtoSchema,
});
