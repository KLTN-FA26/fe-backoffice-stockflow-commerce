/**
 * Form schemas of the pricing request (HOP-DONG-API 18/12 §2.5-2.7, §3.2, §5). Each refine repeats a rule the BE checks
 * again (400 `PRICING_REQUEST_LINES_INVALID` / `_BATCHES_INVALID`, `PRICING_ROUTE_INCOMPLETE`, `VALIDATION_FAILED`).
 */

import {
  PRICING_REQUEST_FORM_LABELS,
  PRICING_ROUTE_LABELS,
} from "@/constants/labels-pricing-request-form";
import { PRICING_REQUEST_LIMITS as LIM } from "@/constants/quote-costing";
import { z } from "zod";

import { toLocalIsoDate } from "@/lib/format/date";

const E = PRICING_REQUEST_FORM_LABELS.errors;

export const todayVn = () => toLocalIsoDate(new Date().toISOString());

/** HOP-DONG-API-L6 §F(1): dưới MOQ = MOQ biết (`lines[].moq` của prefill, bậc giá đầu, đơn vị thùng) và số thùng ít hơn. */
export const belowMoq = (line: { moq: number | null; cartons: number }) =>
  line.moq != null && line.cartons > 0 && line.cartons < line.moq;
const notPast = (day: string) => day >= todayVn();

export const formLineSchema = z.object({
  sku: z.string().min(1),
  designId: z.string().nullable(),
  productName: z.string().nullable(),
  unitsPerCarton: z.number().int(),
  amendsOrderLineId: z.string().nullable(),
  moq: z.number().int().nullable(),
  cartons: z.number({ error: E.cartons }).int(E.cartons).min(1, E.cartons).max(LIM.maxCartons),
  batchCartons: z.array(z.number({ error: E.batchNegative }).int().min(0, E.batchNegative)),
});

/**
 * QUYET-DINH 18/12 bước 2: số thùng, địa chỉ giao, số đợt và số thùng mỗi đợt đủ hết thì Sale mới chốt. BR (§2.5):
 * 1-20 đợt, 1-50 SKU mỗi SKU một dòng, mỗi dòng các đợt cộng đúng số thùng, không đợt nào trống trên mọi dòng, ngày
 * không ở quá khứ và tăng dần, tối đa bằng số đợt.
 */
export const pricingRequestFormSchema = z
  .object({
    customerId: z.string().min(1, E.customerRequired),
    deliveryAddressId: z.string().min(1, E.addressRequired),
    batchCount: z.number().int().min(1, E.batchCount).max(LIM.maxBatches, E.batchCount),
    requestedDeliveryDate: z.string().nullable(),
    deliveryDates: z.array(z.string()),
    salesNote: z.string().max(LIM.salesNoteMax, E.noteMax),
    revisionReason: z.string().max(LIM.reasonMax, E.reasonMax).nullable(),
    belowMoqNote: z.string().max(LIM.belowMoqNoteMax, E.belowMoqNoteMax),
    lines: z.array(formLineSchema).min(1, E.linesRequired).max(LIM.maxLines, E.linesMax),
  })
  .superRefine((form, ctx) => {
    const seen = new Set<string>();
    form.lines.forEach((line, index) => {
      if (seen.has(line.sku))
        ctx.addIssue({ code: "custom", path: ["lines", index, "sku"], message: E.skuDuplicate });
      seen.add(line.sku);
      const sum = line.batchCartons.reduce((total, value) => total + value, 0);
      if (line.batchCartons.length !== form.batchCount || sum !== line.cartons)
        ctx.addIssue({
          code: "custom",
          path: ["lines", index, "batchCartons"],
          message: E.batchSum,
        });
    });
    for (let batch = 0; batch < form.batchCount; batch += 1) {
      const any = form.lines.some((line) => (line.batchCartons[batch] ?? 0) > 0);
      if (!any && form.lines.length > 0)
        ctx.addIssue({ code: "custom", path: ["batchCount"], message: E.emptyBatch(batch + 1) });
    }
    if (form.requestedDeliveryDate && !notPast(form.requestedDeliveryDate))
      ctx.addIssue({ code: "custom", path: ["requestedDeliveryDate"], message: E.datePast });
    const dates = form.deliveryDates.filter(Boolean);
    if (dates.length > form.batchCount)
      ctx.addIssue({ code: "custom", path: ["deliveryDates"], message: E.datesTooMany });
    if (dates.some((day) => !notPast(day)))
      ctx.addIssue({ code: "custom", path: ["deliveryDates"], message: E.datePast });
    if (dates.some((day, index) => index > 0 && day <= dates[index - 1]))
      ctx.addIssue({ code: "custom", path: ["deliveryDates"], message: E.datesOrder });
    // HOP-DONG-API-L6 §F(1): dòng dưới MOQ không bị chặn nhưng phải ghi lý do (BE 400 PRICING_REQUEST_BELOW_MOQ_NOTE_REQUIRED)
    if (form.lines.some(belowMoq) && form.belowMoqNote.trim() === "")
      ctx.addIssue({ code: "custom", path: ["belowMoqNote"], message: E.belowMoqNoteRequired });
    if (form.revisionReason !== null && form.revisionReason.trim() === "")
      ctx.addIssue({ code: "custom", path: ["revisionReason"], message: E.reasonRequired });
  });
export type PricingRequestFormValues = z.infer<typeof pricingRequestFormSchema>;

const R = PRICING_ROUTE_LABELS.errors;

/** §3.2: one warehouse, every line once with a producer; the note is optional (QUYET-DINH bước 3). */
export const lockRouteFormSchema = z.object({
  warehouseId: z.string().min(1, R.warehouseRequired),
  productionNote: z.string().max(LIM.productionNoteMax, R.noteMax),
  lines: z.array(
    z.object({ lineId: z.string(), producerId: z.string().min(1, R.producerRequired) }),
  ),
});
export type LockRouteFormValues = z.infer<typeof lockRouteFormSchema>;

/** §5 POST route-changes: changed lines only, a reason; something must change (else 409 NOTHING_CHANGES). */
export const askRouteChangeSchema = z
  .object({
    warehouseId: z.string(),
    lines: z.array(z.object({ lineId: z.string(), producerId: z.string() })),
    reason: z.string().trim().min(1, E.reasonRequired).max(LIM.routeChangeReasonMax),
  })
  .refine((form) => form.warehouseId !== "" || form.lines.some((line) => line.producerId !== ""), {
    path: ["lines"],
    message: "nothing",
  });
export type AskRouteChangeValues = z.infer<typeof askRouteChangeSchema>;

/** §5 costing: every line of the change, a whole unit cost of at least 1 VND (freight included, QUYET-DINH bước 4). */
export const costRouteChangeSchema = z.object({
  validUntil: z.string().nullable(),
  note: z.string().max(LIM.costNoteMax),
  lines: z.array(z.object({ lineId: z.string(), unitCost: z.number().int().min(1) })),
});
export type CostRouteChangeValues = z.infer<typeof costRouteChangeSchema>;
