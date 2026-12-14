/**
 * Shipping — "Sửa kết quả giao" của Quản lý kho (hợp đồng P6 `POST /fulfillment/shipments/{id}/delivery-outcome-correction`
 * `OutcomeCorrectionRequest`; docs 09 §4.3 bước 10, §5.1). Cùng ô và cùng luật như nhập thay kết quả (P5,
 * `delivery-record-input-schema.ts` — không chép lại luật): file 1–5, từng thùng (BR-52), sự cố cho thùng thiếu / hư (BR-53);
 * thêm lý do sửa bắt buộc ≤ 500, chiều sửa cho phép, chặn lần sửa không đổi gì. `version` (của lô) gắn ở lớp api.
 * Backend phải re-check mọi luật dưới đây (kể cả đơn đã hoàn tất, thùng đã nhập Hàng hoàn — chỉ BE biết).
 */

import { z } from "zod";

import {
  DELIVERY_RECORD_FIELD_MESSAGES as MSG,
  OUTCOME_CORRECTION_FIELD_MESSAGES as F,
  OUTCOME_CORRECTION_LIMITS as L,
} from "@/constants";
import { PACK_SHIPMENT_STATUS } from "@/constants/statuses";

import {
  cartonBody,
  checkCartons,
  checkFiles,
  deliveryFieldsShape,
} from "./delivery-record-input-schema";
import { needsCartons } from "./delivery-record-selectors";
import { outcomeOf, sameCartonOutcomes } from "./outcome-correction-selectors";

import type { DeliveryResult } from "@/constants";
import type { DeliveryRecordRules } from "./delivery-record-input-schema";

const correctionShape = deliveryFieldsShape.extend({
  // 09 §4.3 bước 10: mọi lần sửa bắt buộc lý do
  reason: z.string().trim().min(1, F.reasonRequired).max(L.reasonMax, MSG.tooLong),
});
type CorrectionValues = z.output<typeof correctionShape>;

export interface OutcomeCorrectionRules extends DeliveryRecordRules {
  /** Kết quả mới được phép từ trạng thái hiện hành (`correctionResults`, 09 §5.1). */
  results: readonly DeliveryResult[];
  /** Trạng thái hiện hành của lô + bộ thùng hiện hành — để chặn lần sửa không đổi gì. */
  currentStatus: string;
  currentCartons: readonly { packageId: string; outcome: string; refusalReason?: string | null }[];
}

/** Thân gửi BE: một bộ file chứng cứ (POD khi kết quả mới có thùng nhận, ảnh thất bại khi giao thất bại); chỉ trường của dạng đã chọn. */
function toBody(value: CorrectionValues) {
  const failed = value.result === "FAILED";
  const withCartons = needsCartons(value.result, value.failureReason);
  return {
    outcome: outcomeOf(value.result),
    reason: value.reason,
    evidenceUploadIds: failed ? value.evidenceUploadIds : value.podUploadIds,
    reservation: failed ? undefined : value.reservation,
    failureReason: failed ? value.failureReason : undefined,
    failureNote: failed ? value.failureNote : undefined,
    cartons: withCartons ? value.cartons.map(cartonBody) : undefined,
    incidents: withCartons && value.incidents.length > 0 ? value.incidents : undefined,
  };
}

export function outcomeCorrectionInputSchema(rules: OutcomeCorrectionRules) {
  return correctionShape
    .superRefine((value, ctx) => {
      // 09 §5.1: chỉ các chiều sửa cho phép (giao thất bại → giao thất bại là "sửa lý do", lệnh khác)
      if (!rules.results.includes(value.result)) {
        ctx.addIssue({ code: "custom", path: ["result"], message: F.resultNotAllowed });
      }
      // BR-28 / BR-50 + 09 §4.3 bước 10: 1–5 file chứng cứ; giao thất bại kèm lý do (+ ghi chú khi "Lý do khác")
      checkFiles(value, ctx);
      if (!needsCartons(value.result, value.failureReason)) return;
      // BR-52, BR-53: đủ mọi thùng, dạng có ngoại lệ / từ chối cả lô, lý do + ảnh thùng từ chối, sự cố cho thùng thiếu / hư
      checkCartons(value, rules, ctx);
      // Hợp đồng P6: có ngoại lệ → có ngoại lệ phải là bộ thùng khác (BE 400 DELIVERY_CORRECTION_NOTHING_CHANGED)
      const unchanged =
        value.result === "DELIVERED_WITH_EXCEPTIONS" &&
        rules.currentStatus === PACK_SHIPMENT_STATUS.DELIVERED_WITH_EXCEPTIONS &&
        sameCartonOutcomes(rules.currentCartons, value.cartons);
      if (unchanged) {
        ctx.addIssue({ code: "custom", path: ["cartons"], message: F.nothingChanged });
      }
    })
    .transform(toBody);
}

export type OutcomeCorrectionFormInput = z.input<typeof correctionShape>;
export type OutcomeCorrectionBody = z.output<ReturnType<typeof outcomeCorrectionInputSchema>>;
