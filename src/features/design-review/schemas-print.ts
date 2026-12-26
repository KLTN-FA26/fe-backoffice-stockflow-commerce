/**
 * Thông tin in và lần trả lại gần nhất trên `DesignDraftResponse` — BE nhánh feat/design-print-methods
 * (`design/internal/controller/dto/DesignDraftResponse.java`), FE-02 §A9. Jackson `non_null` → trường null bị bỏ.
 */

import { z } from "zod";

import { DESIGN_RETURN_DECISIONS } from "@/constants";

import { omittedOrNull } from "@/lib/validation/primitives";

/**
 * `DesignDraftResponse.ConfirmedPrint` — thông tin in Điều phối xác nhận khi duyệt, đóng băng trên bản chốt (FE-02 §A9).
 * Màn chi tiết lấy số màu / số bản từ đây, không từ `countedColours`.
 */
export const designConfirmedPrintSchema = z.object({
  methodCode: z.string(),
  methodName: z.string(),
  layout: z.string(),
  colourCount: z.number().int(),
  plateCount: z.number().int(),
  /** Vắng khi số màu nằm trong giới hạn. */
  overLimitReason: omittedOrNull(z.string()),
  /** Vắng khi file không ghi dấu quy cách in. */
  ruleFingerprint: omittedOrNull(z.string()),
});

/**
 * `DesignDraftResponse.Print` — null trước khi khách chọn cách in. `countedColours` / `reviewFlags` ghi lúc gửi lượt;
 * `maxColours` / `overLimitPolicy` của lựa chọn in hiện tại, vắng khi mẫu không còn cho cặp cách in này.
 * `reviewFlags` là các cờ "Cần soát" (`Map<String, Object>` phía BE) — giữ nguyên dạng, màn hình đọc theo khoá.
 */
export const designPrintSchema = z.object({
  methodCode: z.string(),
  methodName: z.string(),
  layout: z.string(),
  countedColours: omittedOrNull(z.number().int()),
  reviewFlags: z
    .array(z.record(z.string(), z.unknown()))
    .nullish()
    .transform((flags) => flags ?? []),
  maxColours: omittedOrNull(z.number().int()),
  overLimitPolicy: omittedOrNull(z.string()),
  /** Chỉ khi `APPROVED`. */
  confirmed: omittedOrNull(designConfirmedPrintSchema),
  /**
   * Dạng file in của thân ly loe theo cách in (`RECT_MEDIAN` / `FLAT_DEVELOPED`, BE `PrintArtwork.taperedForm`); vắng với
   * túi, hộp, ly thẳng, hoặc cách in mẫu không còn cho.
   */
  artworkForm: omittedOrNull(z.string()),
  /** Loại model của mẫu in (`parametric-box`…): hộp gọi tên kiểu vùng in theo mặt. */
  modelKind: z.string().nullish(),
});

/** `DesignDraftResponse.Issue` — lỗi người xem đánh dấu trên một phần tử khi trả lại. */
export const designReturnIssueSchema = z.object({
  rule: z.string(),
  surfaceCode: omittedOrNull(z.string()),
  elementId: omittedOrNull(z.string()),
  note: omittedOrNull(z.string()),
});

/** `DesignDraftResponse.LastReturn` — chỉ có khi bản là nháp bị trả (Sale trả hoặc Điều phối trả). */
export const designLastReturnSchema = z.object({
  decision: z.enum(DESIGN_RETURN_DECISIONS),
  notes: z.string(),
  returnedBy: omittedOrNull(z.string()),
  returnedAt: z.string(),
  issues: z
    .array(designReturnIssueSchema)
    .nullish()
    .transform((issues) => issues ?? []),
  suggestedPrintMethodCode: omittedOrNull(z.string()),
  suggestedPrintLayout: omittedOrNull(z.string()),
});
