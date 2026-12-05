/**
 * Lô hàng hoàn về — DTO của BE `DeliveryFailureCaseResponse` (WF-05 GH-1, D58; docs 17 §4.15, §5.7). Input của các
 * lệnh ghi nằm ở `delivery-failure-input-schemas.ts` (chấm dứt, đóng phần thất lạc) và `redelivery-schemas.ts`.
 *
 * Field null bị BỎ khỏi JSON (Jackson non_null) → `.nullish()` rồi chuẩn hoá null. Enum BE có thể thêm giá trị mới
 * (`decisionOptions`, `redeliveryMode`, `redeliveryFeeState`…) → đọc dễ dãi: giá trị lạ không làm hỏng trang.
 */

import { z } from "zod";

import {
  DELIVERY_FAILURE_CASE_STATUSES,
  DELIVERY_FAILURE_CLOSURES,
  DELIVERY_FAILURE_DECISION_OPTIONS,
  FEE_BEARERS,
  ORDER_DELIVERY_FAILURE_REASONS,
  REDELIVERY_FEE_STATES,
  REDELIVERY_MODES,
  TERMINATION_BASES,
} from "@/constants";
import { ORDER_STATUS_UNKNOWN } from "@/constants/statuses";

/** Giá trị lạ (BE thêm sau) → "UNKNOWN": "Không rõ", không mở thao tác nào. */
const caseStatus = z
  .enum([...DELIVERY_FAILURE_CASE_STATUSES, ORDER_STATUS_UNKNOWN])
  .catch(ORDER_STATUS_UNKNOWN);
const reasonEnum = z.enum([...ORDER_DELIVERY_FAILURE_REASONS, ORDER_STATUS_UNKNOWN]);
const failureReason = reasonEnum.catch(ORDER_STATUS_UNKNOWN);
/** Nguyên nhân Sale ghi khi quyết (D58) — vắng khi chưa quyết; lạ → UNKNOWN. */
const decidedCause = reasonEnum.nullish().catch(ORDER_STATUS_UNKNOWN);
/** F-4: ai đóng hồ sơ CANCELLED. Vắng hoặc lạ → null: nhãn trung tính "Đã đóng", không đoán. */
const closure = z.enum(DELIVERY_FAILURE_CLOSURES).nullish().catch(null);
const redeliveryMode = z.enum(REDELIVERY_MODES).nullish().catch(null);
const terminationBasis = z.enum(TERMINATION_BASES).nullish().catch(null);
const terminationFeeBearer = z.enum(FEE_BEARERS).nullish().catch(null);
/** Trạng thái phí giao lại (vòng 3, `TripFee.decide`); null = phí 0 hoặc chưa bàn giao; lạ → UNKNOWN (không hiện dòng). */
const redeliveryFeeState = z
  .enum([...REDELIVERY_FEE_STATES, ORDER_STATUS_UNKNOWN])
  .nullish()
  .catch(ORDER_STATUS_UNKNOWN);

type DecisionOption = (typeof DELIVERY_FAILURE_DECISION_OPTIONS)[number];
const isDecisionOption = (value: string): value is DecisionOption =>
  (DELIVERY_FAILURE_DECISION_OPTIONS as readonly string[]).includes(value);
/** Lựa chọn quyết định BE tính (`DeliveryFailureService.view`); giá trị lạ bỏ qua — FE không đoán thao tác. */
const decisionOptions = z
  .array(z.string())
  .nullish()
  .catch(null)
  .transform((options) => (options ?? []).filter(isDecisionOption));

/** Đợt có thể đi kèm NGAY BÂY GIỜ (null → không có `WITH_NEXT_BATCH`). */
const nextBatch = z
  .object({
    id: z.string(),
    seq: z.number(),
    windowStart: z.string().nullish(),
    windowEnd: z.string().nullish(),
  })
  .nullish()
  .catch(null);

const money = z.number().nullish();

/** BE `DeliveryFailureCaseResponse` → model FE (field vắng → null, danh sách vắng → rỗng). */
export const deliveryFailureCaseSchema = z
  .object({
    caseId: z.string(),
    orderId: z.string(),
    orderNumber: z.string(),
    customerId: z.string().nullish(),
    customerName: z.string().nullish(),
    customerCode: z.string().nullish(),
    orderStatus: z.string().nullish(),
    shipmentId: z.string(),
    deliveryBatchId: z.string().nullish(),
    receiptId: z.string().nullish(),
    receiptNumber: z.string().nullish(),
    warehouseId: z.string().nullish(),
    warehouseCode: z.string().nullish(),
    warehouseName: z.string().nullish(),
    failureReason, // lý do bên vận chuyển báo — khác `decidedCause`
    failureNote: z.string().nullish(),
    customerAttributable: z.boolean().nullish(),
    status: caseStatus,
    closure,
    openedAt: z.string(),
    awaitingReceipt: z.boolean().nullish(),
    awaitingDecision: z.boolean().nullish(),
    goodsBackAt: z.string().nullish(),
    replyDays: z.number().nullish(),
    /** Đầu ngày SAU ngày cuối, tính từ `goodsBackAt` (mô tả OpenAPI "from openedAt" là sai — §6.5). */
    decisionDueAt: z.string().nullish(),
    overdue: z.boolean().nullish(),
    contractHasFailedDeliveryClause: z.boolean().nullish(),
    decisionOptions,
    noticeAllowed: z.boolean().nullish(),
    nextBatch,
    decidedBy: z.string().nullish(),
    decidedByName: z.string().nullish(),
    decidedAt: z.string().nullish(),
    decidedCause,
    decisionNote: z.string().nullish(),
    redeliveryMode,
    travelsWithBatchId: z.string().nullish(),
    travelsWithBatchSeq: z.number().nullish(),
    redeliveryFeeNet: money,
    redeliveryFeeTaxRate: money,
    redeliveryFeeTax: money,
    redeliveryFeeTotal: money,
    redeliveryFeeState,
    redeliveryFeeCancelledAt: z.string().nullish(),
    redeliveryFeeRefundOwed: money, // 0 nếu không; không giảm sau khi Kế toán hoàn (§6.13)
    failedTripFee: money,
    feeInstallmentId: z.string().nullish(),
    terminationBasis,
    terminationFee: money,
    terminationFeeBearer,
    carrierClaim: z.boolean().nullish(),
    readyForRelease: z.boolean().nullish(),
    /** Giao lại chuyến riêng, mọi thùng còn ở khu xuất → phát hành là lấy luôn tại chỗ, đơn ở khâu kiểm thùng (03/12/2026). */
    straightToCheck: z.boolean().nullish(),
    releasedAt: z.string().nullish(),
    releasedByName: z.string().nullish(),
    redeliveryShipmentId: z.string().nullish(),
    redeliveredAt: z.string().nullish(),
    closedAt: z.string().nullish(),
    lines: z
      .array(z.object({ orderLineId: z.string(), units: z.number(), heldUnits: z.number() }))
      .nullish(),
    cartons: z
      .array(
        z.object({
          lpn: z.string(),
          sku: z.string(),
          lotNumber: z.string().nullish(),
          quantity: z.number(),
          condition: z.string().nullish(),
        }),
      )
      .nullish(),
    version: z.number().nullish(),
  })
  .transform((dto) => ({
    ...dto,
    customerId: dto.customerId ?? null,
    customerName: dto.customerName ?? null,
    customerCode: dto.customerCode ?? null,
    orderStatus: dto.orderStatus ?? null,
    receiptNumber: dto.receiptNumber ?? null,
    warehouseCode: dto.warehouseCode ?? null,
    warehouseName: dto.warehouseName ?? null,
    failureNote: dto.failureNote ?? null,
    closure: dto.closure ?? null,
    awaitingReceipt: dto.awaitingReceipt ?? false,
    awaitingDecision: dto.awaitingDecision ?? false,
    goodsBackAt: dto.goodsBackAt ?? null,
    replyDays: dto.replyDays ?? null,
    decisionDueAt: dto.decisionDueAt ?? null,
    overdue: dto.overdue ?? false,
    // Vắng (BE cũ) → coi như có điều khoản: không khoá phí khi không biết; BE vẫn từ chối (409 FEE_NOT_IN_CONTRACT)
    contractHasFailedDeliveryClause: dto.contractHasFailedDeliveryClause ?? true,
    noticeAllowed: dto.noticeAllowed ?? false,
    nextBatch: dto.nextBatch ?? null,
    decidedByName: dto.decidedByName ?? null,
    decidedAt: dto.decidedAt ?? null,
    decidedCause: dto.decidedCause ?? null,
    decisionNote: dto.decisionNote ?? null,
    redeliveryMode: dto.redeliveryMode ?? null,
    travelsWithBatchId: dto.travelsWithBatchId ?? null,
    travelsWithBatchSeq: dto.travelsWithBatchSeq ?? null,
    redeliveryFeeNet: dto.redeliveryFeeNet ?? null,
    redeliveryFeeTaxRate: dto.redeliveryFeeTaxRate ?? null,
    redeliveryFeeTax: dto.redeliveryFeeTax ?? null,
    redeliveryFeeTotal: dto.redeliveryFeeTotal ?? null,
    redeliveryFeeState: dto.redeliveryFeeState ?? null,
    redeliveryFeeCancelledAt: dto.redeliveryFeeCancelledAt ?? null,
    redeliveryFeeRefundOwed: dto.redeliveryFeeRefundOwed ?? 0,
    failedTripFee: dto.failedTripFee ?? null,
    feeInstallmentId: dto.feeInstallmentId ?? null,
    terminationBasis: dto.terminationBasis ?? null,
    terminationFee: dto.terminationFee ?? null,
    terminationFeeBearer: dto.terminationFeeBearer ?? null,
    carrierClaim: dto.carrierClaim ?? false,
    readyForRelease: dto.readyForRelease ?? false,
    straightToCheck: dto.straightToCheck ?? false,
    releasedAt: dto.releasedAt ?? null,
    releasedByName: dto.releasedByName ?? null,
    redeliveryShipmentId: dto.redeliveryShipmentId ?? null,
    redeliveredAt: dto.redeliveredAt ?? null,
    lines: dto.lines ?? [],
    cartons: dto.cartons ?? [],
  }));

export const deliveryFailureCaseListSchema = z.array(deliveryFailureCaseSchema);

export type DeliveryFailureCase = z.output<typeof deliveryFailureCaseSchema>;
export type DeliveryFailureCaseStatus = DeliveryFailureCase["status"];
export type DeliveryFailureDecisionOption = DecisionOption;
