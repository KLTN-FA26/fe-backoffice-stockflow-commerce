/**
 * Hợp đồng mua bán của đơn — DTO BE `SalesContracts.ContractView` / `PlanSuggestion` (origin/develop 438fe6fb,
 * `order/internal/service/SalesContracts.java`). Jackson `non_null` → trường null bị bỏ → `.nullish()`.
 * Tiền số nguyên VND; số chốt luôn là số BE trả (`totals`, `paymentPlan[].amount`).
 */

import { z } from "zod";

import { SALES_CONTRACT_STATUSES } from "@/constants";

import { contractOpenSupplementSchema } from "@/lib/domain/order-amendment-schema";
import { omittedOrNull } from "@/lib/validation/primitives";

import { contractSignatureSchema, contractTermsShape } from "./sales-contract-esign-schemas";

export const contractPartySchema = z.object({
  name: z.string(),
  taxCode: omittedOrNull(z.string()),
  address: omittedOrNull(z.string()),
  representative: omittedOrNull(z.string()),
  representativeTitle: omittedOrNull(z.string()),
});

export const contractBatchViewSchema = z.object({
  seq: z.number().int(),
  windowStart: omittedOrNull(z.string()),
  windowEnd: omittedOrNull(z.string()),
  /** Giá trị hàng của đợt, có VAT (14 BR-13) — điểm xuất phát của đợt thanh toán gắn với nó. */
  value: z.number(),
  lines: z.array(
    z.object({
      orderLineId: z.string(),
      sku: omittedOrNull(z.string()),
      /** R5-3 (optional): the line's design name. */
      designName: omittedOrNull(z.string()),
      cartons: z.number().int(),
      units: z.number().int(),
    }),
  ),
});

export const contractInstallmentViewSchema = z.object({
  seq: z.number().int(),
  name: z.string(),
  /** `ON_SIGNING` | `BEFORE_DELIVERY` | `AFTER_DELIVERY` (chuỗi để không vỡ khi BE thêm mốc). */
  milestone: z.string(),
  percent: omittedOrNull(z.number()),
  amount: z.number(),
  dueDays: omittedOrNull(z.number().int()),
  deliveryBatchSeq: omittedOrNull(z.number().int()),
  /**
   * R5-12 (optional, signed contracts): the installment's due day — BE `InstallmentView.dueDate`, the same name as on the
   * installment itself — and days overdue (0 when not).
   */
  dueDate: omittedOrNull(z.string()),
  daysOverdue: omittedOrNull(z.number().int()),
});

/**
 * 15 BR-11 (BE 2026-11-26): kiểm tín dụng của hợp đồng nháp không đạt → GỬI sẽ không gửi cho khách mà chuyển Kế toán
 * duyệt trước (`creditReview = PENDING`). Cảnh báo, không chặn nút Gửi.
 */
export const contractCreditWarningSchema = z.object({
  outcome: z.string(),
  creditLimit: omittedOrNull(z.number()),
  exposure: omittedOrNull(z.number()),
  afterDelivery: omittedOrNull(z.number()),
});

/**
 * Lượt Kế toán duyệt tín dụng gần nhất của hợp đồng (BE `SalesContracts.CreditReviewView`, PR #486) — số liệu tại lúc
 * Sale gửi duyệt; `note` là ghi chú khi duyệt hoặc LÝ DO khi từ chối. Chuỗi để không vỡ khi BE thêm giá trị.
 */
export const contractCreditReviewViewSchema = z.object({
  id: z.string(),
  /** `PENDING` | `APPROVED` | `REJECTED` | `WITHDRAWN`. */
  outcome: z.string(),
  /** `OVERDUE` | `OVER_LIMIT` — vì sao phải duyệt. */
  checkOutcome: z.string(),
  creditLimit: omittedOrNull(z.number()),
  exposure: omittedOrNull(z.number()),
  afterDelivery: omittedOrNull(z.number()),
  overdueAmount: omittedOrNull(z.number()),
  contractVersion: z.number().int(),
  submittedAt: z.string(),
  submittedBy: omittedOrNull(z.string()),
  decidedAt: omittedOrNull(z.string()),
  decidedBy: omittedOrNull(z.string()),
  note: omittedOrNull(z.string()),
});

export const salesContractDtoSchema = z.object({
  ...contractTermsShape,
  mergeAskPending: z.boolean().default(false),
  supplementInPreparation: z.boolean().default(false),
  openSupplement: omittedOrNull(contractOpenSupplementSchema),
  contentStaleSince: omittedOrNull(z.string()),
  contentMismatches: z.array(z.string()).nullish(),
  customerSignature: contractSignatureSchema.nullish(),
  companySignature: contractSignatureSchema.nullish(),
  verificationCode: z.string().nullish(),
  id: z.string(),
  contractNumber: z.string(),
  orderId: z.string(),
  orderNumber: z.string(),
  // Giá trị BE thêm sau → UNKNOWN: thẻ hợp đồng vẫn hiện ("Không rõ"), không mở thao tác nào (WF-05 BO-11)
  status: z.union([
    z.enum(SALES_CONTRACT_STATUSES),
    z.string().transform((): "UNKNOWN" => "UNKNOWN"),
  ]),
  seller: contractPartySchema,
  buyer: contractPartySchema,
  freeSampleRounds: z.number().int(),
  totals: z.object({
    netAmount: z.number(),
    taxAmount: z.number(),
    totalAmount: z.number(),
    currency: z.string(),
  }),
  deliverySchedule: z.array(contractBatchViewSchema).default([]),
  paymentPlan: z.array(contractInstallmentViewSchema).default([]),
  sentAt: omittedOrNull(z.string()),
  sentBy: omittedOrNull(z.string()),
  signedOn: omittedOrNull(z.string()),
  signedFileName: omittedOrNull(z.string()),
  signedAt: omittedOrNull(z.string()),
  signedBy: omittedOrNull(z.string()),
  cancelledAt: omittedOrNull(z.string()),
  cancelledBy: omittedOrNull(z.string()),
  cancellationReason: omittedOrNull(z.string()),
  completedAt: omittedOrNull(z.string()),
  version: z.number().int(),
  creditWarning: omittedOrNull(contractCreditWarningSchema),
  returnWindowDays: omittedOrNull(z.number().int()),
  /**
   * WF-05 (BE `SalesContracts.ContractView.appendixAvailable`, 81214e74): GET …/contract/appendix trả 200 đúng khi cờ
   * này true — đã ký và có đợt giao đang hiệu lực khác cửa sổ đã ký. Thiếu (BE cũ) → false: không hiện nút.
   */
  appendixAvailable: z.boolean().default(false),
  /**
   * 15 BR-11 (BE PR #486): `PENDING` = hợp đồng NHÁP đang chờ Kế toán duyệt tín dụng (gửi bị chuyển duyệt, vẫn
   * `status = DRAFT`) — khoá sửa / gửi / gợi ý lịch. Nhận biết qua trường này, KHÔNG qua `status`. Thiếu (BE cũ) hoặc
   * giá trị lạ → `NONE`. Bản của khách luôn `NONE`.
   */
  creditReview: z
    .union([z.enum(["NONE", "PENDING"]), z.string().transform((): "NONE" => "NONE")])
    .default("NONE"),
  latestCreditReview: omittedOrNull(contractCreditReviewViewSchema),
  /**
   * CT2 (HOP-DONG-API-2 §C2): the quote's planned delivery batches (quote found by `converted_order_id`); null for an
   * order without a quote or without the value. Optional until BE-2 ships it.
   */
  plannedDeliveryBatches: omittedOrNull(z.number().int()),
  /**
   * CT2: staff view of a DRAFT only — present when the planned count differs from the rows of the schedule; null for the
   * customer, a non-DRAFT, equal counts or no plan. A warning, never a refusal (QUYET-DINH C1).
   */
  /**
   * Kế hoạch 2 §C (chốt 04/12): các ngày khách gợi ý khi xin báo giá (từ yêu cầu, qua báo giá và đơn) — form hợp đồng gợi ý
   * ngày "giao chậm nhất" cho từng đợt (đợt i lấy ngày i). Thiếu = khách không gợi ý.
   */
  suggestedDeliveryDates: z
    .array(z.string())
    .nullish()
    .transform((value) => value ?? []),
  scheduleWarning: omittedOrNull(
    z.object({ plannedDeliveryBatches: z.number().int(), scheduledBatches: z.number().int() }),
  ),
  /**
   * Chốt 21/12: số đợt của yêu cầu xin giá mà đơn đến từ đó — lịch giao của bản nháp được điền sẵn theo yêu cầu; Sale
   * sửa thoải mái, số đợt khác thì chỉ cảnh báo "Khác yêu cầu". Chỉ hợp đồng NHÁP; null khi đơn không từ yêu cầu xin giá.
   */
  requestedBatchCount: omittedOrNull(z.number().int()),
});

export const salesContractHistoryDtoSchema = z.array(salesContractDtoSchema);

export const paymentPlanSuggestionDtoSchema = z.object({
  contractId: z.string(),
  version: z.number().int(),
  totalAmount: z.number(),
  paymentPlan: z.array(contractInstallmentViewSchema),
});

/** BE `DownloadLink` — đường dẫn tải có hạn. */
export const downloadLinkDtoSchema = z.object({
  url: z.string(),
  expiresAt: omittedOrNull(z.string()),
});

export type SalesContract = z.infer<typeof salesContractDtoSchema>;
export type ContractBatch = z.infer<typeof contractBatchViewSchema>;
export type ContractInstallment = z.infer<typeof contractInstallmentViewSchema>;
export type ContractCreditWarning = z.infer<typeof contractCreditWarningSchema>;
export type ContractCreditReviewView = z.infer<typeof contractCreditReviewViewSchema>;
export type PaymentPlanSuggestion = z.infer<typeof paymentPlanSuggestionDtoSchema>;
