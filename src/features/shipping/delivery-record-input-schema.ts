/**
 * Shipping — "Nhập thay kết quả giao" (hợp đồng P5 `POST /fulfillment/shipments/{id}/delivery-outcome`, GT-16): cùng thân và
 * cùng luật như tài xế ghi trên app (`DeliveryRecordRequest`) + `onBehalfNote` bắt buộc. Ba dạng: đã giao / đã giao, có
 * ngoại lệ (từng thùng) / giao thất bại. `version` (của lô) gắn ở lớp api. Backend phải re-check mọi luật dưới đây.
 */

import { z } from "zod";

import {
  CARTON_OUTCOMES,
  CARTON_REFUSAL_REASONS,
  DELIVERY_RECORD_FAILURE_REASONS,
  DELIVERY_RECORD_FIELD_MESSAGES as MSG,
  DELIVERY_RECORD_LIMITS as L,
  DELIVERY_RESULTS,
} from "@/constants";

import { needsCartons, uncoveredIncidentPackages } from "./delivery-record-selectors";
import { incidentDraftShape } from "./incident-input-schema";
import { optionalText } from "./input-schemas";

import type { DeliveryResult } from "@/constants";

const uploadIds = z.array(z.string());

const cartonShape = z.object({
  packageId: z.string(),
  outcome: z.enum(CARTON_OUTCOMES),
  refusalReason: z.enum(CARTON_REFUSAL_REASONS).optional(),
  photoUploadIds: uploadIds,
  note: optionalText(L.cartonNoteMax),
});

/**
 * Ô chung của "Nhập thay kết quả giao" (P5) và "Sửa kết quả giao" (P6, `outcome-correction-input-schema.ts`): cùng tên trường,
 * cùng luật file / thùng / sự cố bên dưới — chỉ ô lý do khác nhau.
 */
export const deliveryFieldsShape = z.object({
  result: z.enum(DELIVERY_RESULTS, { error: MSG.resultRequired }),
  podUploadIds: uploadIds,
  reservation: optionalText(L.reservationMax),
  failureReason: z.enum(DELIVERY_RECORD_FAILURE_REASONS).optional(),
  failureNote: optionalText(L.failureNoteMax),
  evidenceUploadIds: uploadIds,
  cartons: z.array(cartonShape),
  incidents: z.array(incidentDraftShape),
});

const recordShape = deliveryFieldsShape.extend({
  // GT-16: nhập thay ghi rõ người nhập và lý do
  onBehalfNote: z
    .string()
    .trim()
    .min(1, MSG.onBehalfNoteRequired)
    .max(L.onBehalfNoteMax, MSG.tooLong),
});
type RecordValues = z.output<typeof recordShape>;
/** Phần giá trị mà luật file / thùng dùng — chung cho nhập thay và sửa kết quả. */
export type DeliveryFieldValues = z.output<typeof deliveryFieldsShape>;
type Ctx = z.RefinementCtx;

/** Luật của form: các thùng của lô trên chuyến (`GET …/cartons`) và thùng đã có trong sự cố chưa huỷ. */
export interface DeliveryRecordRules {
  cartonIds: readonly string[];
  /** Mã thùng hiện cho câu lỗi thiếu sự cố. */
  labelOf?: (packageId: string) => string;
  coveredPackageIds?: readonly string[];
  /**
   * P6 (sửa kết quả): thùng đã "Từ chối" kèm ảnh trong kết quả hiện hành — giữ "Từ chối" thì không bắt chụp lại (ảnh cũ vẫn
   * gắn với thùng). ASSUMPTION: hợp đồng P6 để `photoUploadIds` tuỳ chọn; BE kiểm lại.
   */
  photosOnFile?: readonly string[];
}

export const fileCount = (ids: readonly string[]) =>
  ids.length >= L.filesMin && ids.length <= L.filesMax;

export function checkFiles(value: DeliveryFieldValues, ctx: Ctx) {
  // BR-28 / BR-50: POD 1–5 file với đã giao (cả có ngoại lệ); giao thất bại 1–5 ảnh bằng chứng
  if (value.result !== "FAILED" && !fileCount(value.podUploadIds)) {
    ctx.addIssue({ code: "custom", path: ["podUploadIds"], message: MSG.podRequired });
  }
  if (value.result !== "FAILED") return;
  if (!fileCount(value.evidenceUploadIds)) {
    ctx.addIssue({ code: "custom", path: ["evidenceUploadIds"], message: MSG.evidenceRequired });
  }
  if (!value.failureReason) {
    ctx.addIssue({ code: "custom", path: ["failureReason"], message: MSG.reasonRequired });
  } else if (value.failureReason === "OTHER" && !value.failureNote) {
    ctx.addIssue({ code: "custom", path: ["failureNote"], message: MSG.noteRequiredForOther });
  }
}

export function checkCartons(
  value: Pick<DeliveryFieldValues, "result" | "cartons" | "incidents">,
  rules: DeliveryRecordRules,
  ctx: Ctx,
) {
  const ids = value.cartons.map((carton) => carton.packageId);
  // Hợp đồng P5: phải đủ MỌI thùng của lô trên chuyến, mỗi thùng một lần (BE 400 DELIVERY_CARTONS_INCOMPLETE)
  const complete =
    ids.length === rules.cartonIds.length &&
    new Set(ids).size === ids.length &&
    rules.cartonIds.every((id) => ids.includes(id));
  if (!complete)
    ctx.addIssue({ code: "custom", path: ["cartons"], message: MSG.cartonsIncomplete });
  if (value.result === "DELIVERED_WITH_EXCEPTIONS") {
    // §5.1: có ngoại lệ = ≥ 1 thùng nhận và ≥ 1 thùng từ chối / thiếu (BE 400 DELIVERY_EXCEPTION_SHAPE)
    const received = value.cartons.some((carton) => carton.outcome === "RECEIVED");
    const exception = value.cartons.some((carton) => carton.outcome !== "RECEIVED");
    if (!received || !exception) {
      ctx.addIssue({ code: "custom", path: ["cartons"], message: MSG.exceptionShape });
    }
  } else if (value.cartons.some((carton) => carton.outcome !== "REFUSED")) {
    // §4.3 bước 4: khách từ chối cả lô → mọi thùng REFUSED
    ctx.addIssue({ code: "custom", path: ["cartons"], message: MSG.refusedAll });
  }
  value.cartons.forEach((carton, index) => {
    if (carton.outcome !== "REFUSED") return;
    // BR-52: thùng từ chối bắt buộc lý do theo tiêu chí và ≥ 1 ảnh
    if (!carton.refusalReason) {
      const path = ["cartons", index, "refusalReason"];
      ctx.addIssue({ code: "custom", path, message: MSG.refusalReasonRequired });
    }
    if (carton.photoUploadIds.length === 0 && !rules.photosOnFile?.includes(carton.packageId)) {
      const path = ["cartons", index, "photoUploadIds"];
      ctx.addIssue({ code: "custom", path, message: MSG.refusalPhotoRequired });
    }
  });
  // BR-53: thùng thiếu / từ chối do hư phải có sự cố vận chuyển (trong lệnh này hoặc sự cố chưa huỷ đã có)
  const uncovered = uncoveredIncidentPackages(
    value.cartons,
    value.incidents,
    rules.coveredPackageIds,
  );
  if (uncovered.length > 0) {
    const codes = uncovered.map((id) => rules.labelOf?.(id) ?? id).join(", ");
    ctx.addIssue({ code: "custom", path: ["incidents"], message: MSG.incidentRequired(codes) });
  }
}

/** Thùng gửi BE: lý do + ảnh chỉ với thùng từ chối. */
export function cartonBody(carton: DeliveryFieldValues["cartons"][number]) {
  return carton.outcome === "REFUSED"
    ? carton
    : { packageId: carton.packageId, outcome: carton.outcome, note: carton.note };
}

/** Thân gửi BE: chỉ trường thuộc về dạng kết quả đã chọn. */
function toBody(value: RecordValues) {
  const result: DeliveryResult = value.result;
  const withCartons = needsCartons(result, value.failureReason);
  const cartons = value.cartons.map(cartonBody);
  const incidents = withCartons && value.incidents.length > 0 ? value.incidents : undefined;
  const base = { result, onBehalfNote: value.onBehalfNote };
  if (result === "FAILED") {
    return {
      ...base,
      failureReason: value.failureReason,
      failureNote: value.failureNote,
      evidenceUploadIds: value.evidenceUploadIds,
      cartons: withCartons ? cartons : undefined,
      incidents,
    };
  }
  return {
    ...base,
    podUploadIds: value.podUploadIds,
    reservation: value.reservation,
    cartons: withCartons ? cartons : undefined,
    incidents,
  };
}

export function deliveryRecordInputSchema(rules: DeliveryRecordRules) {
  return recordShape
    .superRefine((value, ctx) => {
      checkFiles(value, ctx);
      if (needsCartons(value.result, value.failureReason)) checkCartons(value, rules, ctx);
    })
    .transform(toBody);
}

/** Kiểu dùng qua `types.ts`. */
export type DeliveryRecordFormInput = z.input<typeof recordShape>;
export type DeliveryRecordBody = z.output<ReturnType<typeof deliveryRecordInputSchema>>;
