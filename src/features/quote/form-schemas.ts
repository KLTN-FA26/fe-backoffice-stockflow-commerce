/**
 * Báo giá — schema của form lập / sửa (BE `QuoteRequests.Create` / `Edit`, origin/develop 438fe6fb, + phí vận chuyển
 * theo ngân sách xe — HOP-DONG-API shipping-fee-2026-12-01 §3.3 Q1). Giá trị form là chuỗi (ô nhập); `form-body.ts` đổi
 * sang body BE (`quoteSaveBodySchema`, strict). Form strict: khoá lạ là lỗi, không lọt sang BE.
 */

import { z } from "zod";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { PLATE_FEE_LABELS, PLATE_FEE_TAX_RATE_LIMIT } from "@/constants/labels-quote-pricing";
import { QUOTE_PROJECT_LABELS } from "@/constants/labels-quote-project";
import { CUSTOMER_ADDRESS_LIMITS as LIMITS } from "@/constants/numbers";
import { phone } from "@/lib/validation/primitives";

import { quoteLineInputSchema, todayVn } from "./form-line-schema";
import { refineBatchSplit } from "./form-refines";
import { plannedBatchesOf, wholeOf } from "./shipping-estimate-rules";

export { quoteLineInputSchema, tierInputSchema, todayVn } from "./form-line-schema";

const PLAN = QUOTE_FORM_LABELS.deliveryPlan;
const ADDRESS = QUOTE_FORM_LABELS.addressDialog.errors;

/* ── Input (form) ────────────────────────────────────────────────────── */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** BE QUOTE_PROJECT_REQUIRED: nháp cũ có projectOptional được miễn chọn dự án. */
export const quoteProjectMissing = (
  projectId: string | undefined,
  projectOptional: boolean | undefined,
) => !projectOptional && !UUID.test((projectId ?? "").trim());
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const INT = /^\d+$/;
/** Pricing plan §3 (BE `@Digits(3, 2)`, `< 100`): a VAT percent with at most two decimals. */
const RATE = /^\d{1,2}(\.\d{1,2})?$/;
const isPlateTaxRate = (value: string) =>
  RATE.test(value) && Number(value) < PLATE_FEE_TAX_RATE_LIMIT;

export const quoteFormSchema = z
  .object({
    customerId: z.string().regex(UUID, "Chọn khách hàng"),
    validUntil: z.string().regex(DAY, "Chọn ngày hết hiệu lực"),
    requestedDeliveryDate: z.string().trim(),
    terms: z.string().trim().max(2000, "Tối đa 2.000 ký tự"),
    lines: z.array(quoteLineInputSchema).min(1, "Cần ít nhất một dòng").max(50, "Tối đa 50 dòng"),
    /**
     * Phí khuôn BE tự thêm cho SKU sản xuất lần đầu (14 BR-17); để trống được khi lưu nháp. Phí vận chuyển không còn nhập
     * tay: BE tính bằng tổng phụ phí × thùng (VC-1, HOP-DONG-API §1.6, `QUOTE_SHIPPING_FEE_DERIVED`).
     */
    plateFees: z.array(
      z.object({
        sku: z.string(),
        amount: z.string().trim(),
        /** Pricing plan §3: VAT % riêng của phí khuôn; "" = theo bảng phí khuôn mặc định / VAT chuẩn (BE chọn). */
        taxRate: z.string().trim().optional(),
      }),
    ),
    /** VC-10 (§1.2): 1..20, luôn gửi (mặc định 1). */
    plannedDeliveryBatches: z.string().trim().default("1"),
    /** VC-7 (14 BR-38 mới, §1.7): một địa chỉ SHIPPING của khách; "" = chưa chọn (nháp vẫn lưu, chưa gửi được). */
    deliveryAddressId: z.string().trim().default(""),
    /** VC-9 (§1.7): kho dự kiến xuất, chỉ để tính tuyến; "" = chưa chọn. */
    originWarehouseId: z.string().trim().default(""),
    /** QF: province — code and name together ("" = none); taken from the address once one is chosen (§1.7). */
    deliveryProvinceCode: z.string().trim().optional(),
    deliveryProvinceName: z.string().trim().optional(),
    /** Flow audit 2026-12-03 §2: dự án thiết kế của báo giá; "" = chưa chọn. */
    projectId: z.string().trim().default(""),
    /**
     * Báo giá cũ chưa có dự án đang sửa: dự án không bắt buộc (BE chỉ nhận gắn một lần cho nháp cũ, `QuoteRequests.Edit`).
     * Không gửi BE.
     */
    projectOptional: z.boolean().default(false),
    /**
     * Báo giá bổ sung (flow audit 2026-12-03 §6): dòng đơn bỏ khi khách chấp nhận (BE `Edit.removedOrderLineIds`, gửi đủ
     * mỗi lần lưu). Báo giá thường luôn `[]`.
     */
    removedOrderLineIds: z.array(z.string()).max(50).optional(),
  })
  .strict()
  .superRefine((form, ctx) => {
    // BE 400 QUOTE_PROJECT_REQUIRED: báo giá mới phải thuộc một dự án của khách.
    if (quoteProjectMissing(form.projectId, form.projectOptional))
      ctx.addIssue({ code: "custom", path: ["projectId"], message: QUOTE_PROJECT_LABELS.required });
    // BE: validUntil phải ở tương lai.
    if (form.validUntil && form.validUntil <= todayVn())
      ctx.addIssue({
        code: "custom",
        path: ["validUntil"],
        message: "Hạn hiệu lực phải sau hôm nay",
      });
    // BE `refusal.quote.requestedDatePast`: ngày giao khách yêu cầu không ở quá khứ (hôm nay được).
    if (form.requestedDeliveryDate) {
      if (!DAY.test(form.requestedDeliveryDate))
        ctx.addIssue({
          code: "custom",
          path: ["requestedDeliveryDate"],
          message: "Ngày không hợp lệ",
        });
      else if (form.requestedDeliveryDate < todayVn())
        ctx.addIssue({
          code: "custom",
          path: ["requestedDeliveryDate"],
          message: "Ngày giao không được ở quá khứ",
        });
    }
    // BE: mỗi SKU chỉ một dòng.
    const seen = new Set<string>();
    form.lines.forEach((line, index) => {
      const sku = line.sku.trim().toUpperCase();
      if (sku && seen.has(sku))
        ctx.addIssue({
          code: "custom",
          path: ["lines", index, "sku"],
          message: "SKU đã có ở dòng khác",
        });
      seen.add(sku);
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
    // QF (HOP-DONG-API-2 §C1, BE `@Min(1) @Max(20)`, `ck_quote_planned_delivery_batches`); VC-10: luôn có số đợt.
    const batches = wholeOf(form.plannedDeliveryBatches);
    if (batches === null || batches !== plannedBatchesOf(form.plannedDeliveryBatches))
      ctx.addIssue({
        code: "custom",
        path: ["plannedDeliveryBatches"],
        message: PLAN.batchesInvalid,
      });
    else refineBatchSplit(form.lines, batches, ctx);
    // QF: both province fields or none (BE 400 VALIDATION_FAILED on `deliveryProvinceName`, `ck_quote_delivery_province`).
    if (!form.deliveryProvinceCode !== !form.deliveryProvinceName)
      ctx.addIssue({
        code: "custom",
        path: ["deliveryProvinceName"],
        message: PLAN.provinceIncomplete,
      });
  });

export const cancelReasonSchema = z
  .string()
  .trim()
  .min(1, "Ghi lý do huỷ")
  .max(500, "Tối đa 500 ký tự");

const required = (message: string, max: number) =>
  z.string().trim().min(1, message).max(max, ADDRESS.tooLong(max));

/**
 * VC-7 (14 BR-38 mới, HOP-DONG-API §1.7, O-22): địa chỉ giao Sale gõ mới trên báo giá, lưu vào sổ địa chỉ của khách. Cần
 * người nhận, số điện thoại và phường / xã — đơn cần đủ ba thứ khi lên đơn (`OrderAddressSnapshot`); giới hạn độ dài như
 * BE `SaveAddressRequest`. Toạ độ của gợi ý Goong đã chọn (18 BR-13): có đủ hoặc không có.
 */
export const quoteAddressFormSchema = z
  .object({
    recipientName: required(ADDRESS.recipient, LIMITS.recipientNameMax),
    phone: z.string().trim().pipe(phone),
    line1: required(ADDRESS.line1, LIMITS.lineMax),
    line2: z.string().trim().max(LIMITS.lineMax, ADDRESS.tooLong(LIMITS.lineMax)),
    provinceCode: z.string().trim().min(1, ADDRESS.province),
    provinceName: required(ADDRESS.province, LIMITS.divisionNameMax),
    wardCode: z.string().trim().min(1, ADDRESS.ward),
    wardName: required(ADDRESS.ward, LIMITS.divisionNameMax),
    latitude: z.number().nullable(),
    longitude: z.number().nullable(),
  })
  .strict();
