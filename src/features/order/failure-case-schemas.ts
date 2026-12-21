/**
 * Ca giao thất bại — phần P7 của `FailureCaseResponse` (hợp đồng API P7 §A; docs 17 §4.15, §5.7). Ghép vào
 * `deliveryFailureCaseSchema` (cùng endpoint, ca cũ D58 vẫn đọc các ô cũ — `legacy = true`).
 *
 * Field null bị BỎ khỏi JSON (Jackson non_null) → `.nullish()` rồi chuẩn hoá. Enum BE có thể thêm giá trị → đọc dễ dãi:
 * quyết định lạ bị bỏ khỏi `allowedDecisions` (FE không đoán thao tác), mục lịch sử lạ hiện "Không rõ".
 */

import { z } from "zod";

import {
  FAILURE_DECISIONS,
  FAILURE_FAULT_GROUPS,
  FEE_BEARERS,
  TERMINATION_BASES,
} from "@/constants";
import { ORDER_STATUS_UNKNOWN } from "@/constants/statuses";

type FailureDecision = (typeof FAILURE_DECISIONS)[number];
const isDecision = (value: string): value is FailureDecision =>
  (FAILURE_DECISIONS as readonly string[]).includes(value);

export const faultGroupSchema = z.enum(FAILURE_FAULT_GROUPS);
const faultGroup = faultGroupSchema.nullish().catch(null);
const decisionEnum = z
  .enum([...FAILURE_DECISIONS, ORDER_STATUS_UNKNOWN])
  .catch(ORDER_STATUS_UNKNOWN);
const money = z.number().nullish();

/** Một lần Sale quyết (bảng `delivery_failure_decision`, chỉ ghi thêm trừ `withdrawn*` — GT-30). */
export const failureDecisionEntrySchema = z
  .object({
    decisionId: z.string(),
    seq: z.number().int(),
    decision: decisionEnum,
    faultGroup,
    basisNote: z.string().nullish(),
    travelsWithBatchId: z.string().nullish(),
    travelsWithBatchSeq: z.number().int().nullish(),
    addressAmendmentId: z.string().nullish(),
    terminationBasis: z.enum(TERMINATION_BASES).nullish().catch(null),
    cancellationFee: money,
    cancellationFeeBearer: z.enum(FEE_BEARERS).nullish().catch(null),
    redeliveryFee: money,
    redeliveryFeeTax: money,
    feeInstallmentId: z.string().nullish(),
    // HOP-DONG-API-L6 §D: phí giao lại do Kế toán nhập — có phí phải nhập (`feeExpected`), đang chờ (`feePending`)
    feeExpected: z.boolean().nullish(),
    feePending: z.boolean().nullish(),
    feeEnteredAt: z.string().nullish(),
    feeEnteredBy: z.string().nullish(),
    feeEnteredByName: z.string().nullish(),
    redeliveryShipmentId: z.string().nullish(),
    redeliveryShipmentCode: z.string().nullish(),
    decidedAt: z.string(),
    decidedByName: z.string().nullish(),
    onBehalf: z.boolean().nullish(),
    withdrawnAt: z.string().nullish(),
    withdrawnReason: z.string().nullish(),
  })
  .transform((dto) => ({
    ...dto,
    faultGroup: dto.faultGroup ?? null,
    basisNote: dto.basisNote ?? null,
    travelsWithBatchId: dto.travelsWithBatchId ?? null,
    travelsWithBatchSeq: dto.travelsWithBatchSeq ?? null,
    addressAmendmentId: dto.addressAmendmentId ?? null,
    terminationBasis: dto.terminationBasis ?? null,
    cancellationFee: dto.cancellationFee ?? null,
    cancellationFeeBearer: dto.cancellationFeeBearer ?? null,
    redeliveryFee: dto.redeliveryFee ?? null,
    redeliveryFeeTax: dto.redeliveryFeeTax ?? null,
    feeInstallmentId: dto.feeInstallmentId ?? null,
    feeExpected: dto.feeExpected ?? false,
    feePending: dto.feePending ?? false,
    feeEnteredAt: dto.feeEnteredAt ?? null,
    feeEnteredBy: dto.feeEnteredBy ?? null,
    feeEnteredByName: dto.feeEnteredByName ?? null,
    redeliveryShipmentId: dto.redeliveryShipmentId ?? null,
    redeliveryShipmentCode: dto.redeliveryShipmentCode ?? null,
    decidedByName: dto.decidedByName ?? null,
    onBehalf: dto.onBehalf ?? false,
    withdrawnAt: dto.withdrawnAt ?? null,
    withdrawnReason: dto.withdrawnReason ?? null,
  }));

/** Đợt sau có thể giao kèm (chưa release, cùng kho, cùng địa chỉ — BE tính). */
const nextBatchSchema = z.object({
  deliveryBatchId: z.string(),
  seq: z.number().int(),
  warehouseId: z.string().nullish(),
});

/**
 * Phụ lục đổi địa chỉ giao đã có hiệu lực, chọn được cho `REDELIVER_NEW_ADDRESS`. BE P7 đã xác nhận (luôn có, có thể rỗng);
 * rỗng → quyết định 3 khoá kèm câu giải thích.
 */
const addressAmendmentSchema = z.object({
  amendmentId: z.string(),
  address: z.string().nullish(),
  effectiveAt: z.string().nullish(),
});

/** Ô P7 của `FailureCaseResponse` (không trùng tên với ô D58 — tránh TS2783 khi spread). */
export const failureCaseP7Shape = {
  shipmentCode: z.string().nullish(),
  deliveryBatchSeq: z.number().int().nullish(),
  legacy: z.boolean().nullish(),
  firstFailedOn: z.string().nullish(),
  replyDueOn: z.string().nullish(),
  faultGroup,
  closedReason: z.string().nullish(),
  goodsBack: z.boolean().nullish(),
  allowedDecisions: z
    .array(z.string())
    .nullish()
    .catch(null)
    .transform((values) => (values ?? []).filter(isDecision)),
  nextBatches: z.array(nextBatchSchema).nullish().catch(null),
  addressAmendments: z.array(addressAmendmentSchema).nullish().catch(null),
  decisions: z.array(failureDecisionEntrySchema).nullish(),
};

type P7Raw = z.output<z.ZodObject<typeof failureCaseP7Shape>>;

/**
 * Chuẩn hoá ô P7. Vắng `legacy` (BE cũ chưa có P7) → ca cũ: chỉ đọc, giữ hiển thị D58. Lịch sử quyết định cũ nhất trước.
 */
export function normaliseFailureCaseP7(dto: P7Raw) {
  return {
    shipmentCode: dto.shipmentCode ?? null,
    deliveryBatchSeq: dto.deliveryBatchSeq ?? null,
    legacy: dto.legacy ?? true,
    firstFailedOn: dto.firstFailedOn ?? null,
    replyDueOn: dto.replyDueOn ?? null,
    faultGroup: dto.faultGroup ?? null,
    closedReason: dto.closedReason ?? null,
    goodsBack: dto.goodsBack ?? false,
    allowedDecisions: dto.allowedDecisions,
    nextBatches: dto.nextBatches ?? [],
    addressAmendments: dto.addressAmendments ?? [],
    decisions: [...(dto.decisions ?? [])].sort((a, b) => a.seq - b.seq),
  };
}

export type FailureDecisionEntry = z.output<typeof failureDecisionEntrySchema>;
export type FailureFaultGroup = z.infer<typeof faultGroupSchema>;
export type { FailureDecision };
