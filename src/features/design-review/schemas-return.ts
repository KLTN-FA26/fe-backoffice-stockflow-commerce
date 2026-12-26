/**
 * Trả lại một bản thiết kế — dùng chung bước Sale (`POST /design-sales-reviews/{id}/designs/{designId}/return`) và bước
 * Điều phối (`POST /designs/{id}/reviews` với `approved: false`). BE `ReturnRequest` / `IssueRequest`, FE-02 §B6, §B8.
 * Cùng với đó: các cách in của mẫu để người xem đề xuất (`GET /print-methods/effective?sku=`, FE-02 §B5).
 */

import { z } from "zod";

import {
  DESIGN_ISSUE_RULES,
  DESIGN_REASON_MAX,
  DESIGN_RETURN_LIMITS,
  DESIGN_SURFACES,
} from "@/constants";

const reasonTooLong = `Tối đa ${DESIGN_REASON_MAX} ký tự`;

/**
 * Một lỗi theo phần tử. FE-01 luật 9: trả lại phải có ghi chú — nằm ở `notes`; lỗi là tuỳ chọn. Mặt in vắng = cả bản.
 * `elementId` (BE cho phép, chỉ khi có `surfaceCode`) không nhập ở đây: là id nội bộ của tài liệu, người xem không gõ
 * được (shared-components R2) — chờ màn xem tài liệu cho chọn phần tử.
 */
export const designReturnIssueInputSchema = z.object({
  rule: z.enum(DESIGN_ISSUE_RULES, { error: "Chọn loại lỗi" }),
  surfaceCode: z.enum(DESIGN_SURFACES).or(z.literal("")),
  note: z
    .string()
    .trim()
    .max(DESIGN_RETURN_LIMITS.issueNoteMax, `Tối đa ${DESIGN_RETURN_LIMITS.issueNoteMax} ký tự`),
});

/**
 * Form "Trả lại" — FE-01 luật 2 (chỉ đề xuất cách in, khách tự đổi), luật 9 (ghi chú bắt buộc). `suggestion` là một
 * lựa chọn "<mã cách in>|<kiểu vùng in>" nên cặp gửi lên BE luôn đủ cả hai hoặc không có (BE từ chối gửi một nửa).
 */
export const designReturnFormSchema = z.object({
  notes: z
    .string()
    .trim()
    .min(1, "Nhập lý do trả lại để khách biết cần sửa gì")
    .max(DESIGN_REASON_MAX, reasonTooLong),
  issues: z
    .array(designReturnIssueInputSchema)
    .max(DESIGN_RETURN_LIMITS.issuesMax, `Tối đa ${DESIGN_RETURN_LIMITS.issuesMax} lỗi`),
  suggestion: z.string(),
});

export type DesignReturnForm = z.input<typeof designReturnFormSchema>;

/** Phần thân `ReturnRequest` sau ghi chú: lỗi (bỏ trường rỗng) và cặp cách in đề xuất. */
export interface DesignReturnExtras {
  issues: { rule: string; surfaceCode?: string; note?: string }[];
  suggestedPrintMethodCode?: string;
  suggestedPrintLayout?: string;
}

export const SUGGESTION_SEPARATOR = "|";

export function toReturnBody(
  form: z.output<typeof designReturnFormSchema>,
): { notes: string } & DesignReturnExtras {
  const [method, layout] = form.suggestion.split(SUGGESTION_SEPARATOR);
  return {
    notes: form.notes,
    issues: form.issues.map(({ rule, surfaceCode, note }) => ({
      rule,
      ...(surfaceCode ? { surfaceCode } : {}),
      ...(note ? { note } : {}),
    })),
    ...(method && layout ? { suggestedPrintMethodCode: method, suggestedPrintLayout: layout } : {}),
  };
}

/** `EffectivePrintRulesResponse` — chỉ phần màn trả lại cần: các lựa chọn in của từng mẫu. Trường khác bị bỏ qua. */
export const effectivePrintChoicesSchema = z.object({
  templates: z.array(
    z.object({
      code: z.string(),
      shape: z.string().nullish(),
      options: z.array(
        z.object({
          methodCode: z.string(),
          methodName: z.string(),
          printLayout: z.string(),
        }),
      ),
    }),
  ),
});
export type EffectivePrintChoices = z.infer<typeof effectivePrintChoicesSchema>;
