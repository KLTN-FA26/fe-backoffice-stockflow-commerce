/**
 * Báo giá — schema của form sửa (EditQuote, HOP-DONG-API 2026-12-18 §6.2). Báo giá luôn lập từ một yêu cầu giá đã có giá
 * vốn: khách, dòng, số thùng, địa chỉ, số đợt và dự án là của yêu cầu, chỉ đọc. Sale sửa giá một thùng, phụ phí, phí
 * khuôn, hiệu lực và điều khoản. Giá trị form là chuỗi (ô nhập); `form-body.ts` đổi sang body BE (strict).
 */

import { z } from "zod";

import { PLATE_FEE_LABELS, PLATE_FEE_TAX_RATE_LIMIT } from "@/constants/labels-quote-pricing";

import { quoteLineInputSchema, todayVn } from "./form-line-schema";

export { quoteLineInputSchema, todayVn } from "./form-line-schema";

/* ── Input (form) ────────────────────────────────────────────────────── */

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const INT = /^\d+$/;
/** Pricing plan §3 (BE `@Digits(3, 2)`, `< 100`): a VAT percent with at most two decimals. */
const RATE = /^\d{1,2}(\.\d{1,2})?$/;
const isPlateTaxRate = (value: string) =>
  RATE.test(value) && Number(value) < PLATE_FEE_TAX_RATE_LIMIT;

export const quoteFormSchema = z
  .object({
    validUntil: z.string().regex(DAY, "Chọn ngày hết hiệu lực"),
    terms: z.string().trim().max(2000, "Tối đa 2.000 ký tự"),
    lines: z.array(quoteLineInputSchema).min(1, "Cần ít nhất một dòng").max(50, "Tối đa 50 dòng"),
    /**
     * Phí khuôn BE tự thêm cho SKU sản xuất lần đầu (14 BR-17); để trống được khi lưu nháp. Không còn phí vận chuyển: giá
     * một thùng đã gồm giao hàng (chủ dự án 18/12/2026).
     */
    plateFees: z.array(
      z.object({
        sku: z.string(),
        amount: z.string().trim(),
        /** Pricing plan §3: VAT % riêng của phí khuôn; "" = theo bảng phí khuôn mặc định / VAT chuẩn (BE chọn). */
        taxRate: z.string().trim().optional(),
      }),
    ),
    /**
     * Báo giá bổ sung (flow audit 2026-12-03 §6): dòng đơn bỏ khi khách chấp nhận (BE `Edit.removedOrderLineIds`, gửi đủ
     * mỗi lần lưu). Báo giá thường luôn `[]`.
     */
    removedOrderLineIds: z.array(z.string()).max(50).optional(),
  })
  .strict()
  .superRefine((form, ctx) => {
    // BE: validUntil phải ở tương lai.
    if (form.validUntil && form.validUntil <= todayVn())
      ctx.addIssue({
        code: "custom",
        path: ["validUntil"],
        message: "Hạn hiệu lực phải sau hôm nay",
      });
    form.plateFees.forEach((fee, index) => {
      if (fee.amount && !INT.test(fee.amount))
        ctx.addIssue({
          code: "custom",
          path: ["plateFees", index, "amount"],
          message: "Số tiền nguyên VND, ≥ 0",
        });
      if (fee.taxRate && !isPlateTaxRate(fee.taxRate))
        ctx.addIssue({
          code: "custom",
          path: ["plateFees", index, "taxRate"],
          message: PLATE_FEE_LABELS.taxRateInvalid,
        });
    });
  });

export const cancelReasonSchema = z
  .string()
  .trim()
  .min(1, "Ghi lý do huỷ")
  .max(500, "Tối đa 500 ký tự");
