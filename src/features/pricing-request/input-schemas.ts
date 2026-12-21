/**
 * Form schemas of the pricing request (HOP-DONG-API §2.5-2.7, §3.1). Each refine repeats a rule the BE checks again
 * (400 `PRICING_REQUEST_LINES_INVALID` / `_BATCHES_INVALID`, `VALIDATION_FAILED`).
 */

import {
  PRICING_FEASIBILITY_LABELS,
  PRICING_REQUEST_FORM_LABELS,
} from "@/constants/labels-pricing-request-form";
import { PRICING_REQUEST_LIMITS as LIM } from "@/constants/quote-costing";
import { z } from "zod";

import { toLocalIsoDate } from "@/lib/format/date";

import { batchDates } from "./selectors";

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
 * không ở quá khứ và tăng dần, mỗi đợt một ngày, ngày đợt 1 là ngày giao mong muốn (điền liền từ đợt 1, không bỏ trống
 * đợt giữa).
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
        // Keyed by the batch, not by "Số đợt": the form shows it at the line table it is about.
        ctx.addIssue({
          code: "custom",
          path: ["batches", batch],
          message: E.emptyBatch(batch + 1),
        });
    }
    if (form.batchCount <= 1) {
      if (form.requestedDeliveryDate && !notPast(form.requestedDeliveryDate))
        ctx.addIssue({ code: "custom", path: ["requestedDeliveryDate"], message: E.datePast });
    } else {
      // Several batches: batch 1's date is the requested date (one value, see batchDates), every date on its batch's
      // own picker, so each refusal is marked on the batch dates.
      const slots = batchDates(form);
      const lastFilled = slots.findLastIndex(Boolean);
      const firstBlank = slots.indexOf("");
      if (lastFilled > 0 && firstBlank === 0)
        ctx.addIssue({ code: "custom", path: ["deliveryDates"], message: E.dateFirst });
      else if (firstBlank >= 0 && firstBlank < lastFilled)
        ctx.addIssue({ code: "custom", path: ["deliveryDates"], message: E.datesGap });
      const dates = slots.filter(Boolean);
      if (dates.some((day) => !notPast(day)))
        ctx.addIssue({ code: "custom", path: ["deliveryDates"], message: E.datePast });
      if (dates.some((day, index) => index > 0 && day <= dates[index - 1]))
        ctx.addIssue({ code: "custom", path: ["deliveryDates"], message: E.datesOrder });
    }
    // HOP-DONG-API-L6 §F(1): dòng dưới MOQ không bị chặn nhưng phải ghi lý do (BE 400 PRICING_REQUEST_BELOW_MOQ_NOTE_REQUIRED)
    if (form.lines.some(belowMoq) && form.belowMoqNote.trim() === "")
      ctx.addIssue({ code: "custom", path: ["belowMoqNote"], message: E.belowMoqNoteRequired });
    if (form.revisionReason !== null && form.revisionReason.trim() === "")
      ctx.addIssue({ code: "custom", path: ["revisionReason"], message: E.reasonRequired });
  });
export type PricingRequestFormValues = z.infer<typeof pricingRequestFormSchema>;

const F = PRICING_FEASIBILITY_LABELS.errors;

/** §3.1 "Đáp ứng được": an optional note, at most 1000 characters (blank = none). */
export const feasibilityFormSchema = z.object({
  note: z.string().max(LIM.feasibilityNoteMax, F.noteMax),
});
export type FeasibilityFormValues = z.infer<typeof feasibilityFormSchema>;
