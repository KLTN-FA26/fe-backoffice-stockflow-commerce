/**
 * Phần 8 — DTO của BE (`CustomerPayableController`, `CustomerPayableResponses`; hợp đồng API P8 §C, §D): số tiền phải
 * trả khách của đơn kèm lựa chọn hoàn / khoản trừ (TT-1, TT-11, TT-19), và khoản trừ của khách (BR-36, docs 15 §5.6).
 * Enum đọc khoan dung như `schemas.ts`: giá trị BE thêm sau → `UNKNOWN` ("Không rõ", không thao tác).
 */

import { z } from "zod";

import {
  CUSTOMER_CREDIT_STATUSES,
  PAYABLE_CHOICES,
  PAYABLE_SOURCE_KINDS,
  PAYABLE_SOURCE_LABELS,
  PAYMENT_UNKNOWN,
  RECEIPT_API_STATUSES,
} from "@/constants/payment";
import { bePageSchema } from "@/lib/api/page-schema";

function tolerant<const T extends readonly [string, ...string[]]>(values: T) {
  return z.enum([...values, PAYMENT_UNKNOWN]).catch(PAYMENT_UNKNOWN);
}

/** Khoản trừ sinh từ đơn (trên `OrderPayables` / `OrderRefundResponse`) — không có `version`. */
export const creditSummaryDtoSchema = z.object({
  creditId: z.string(),
  code: z.string(),
  amount: z.number(),
  usedAmount: z.number(),
  refundedAmount: z.number(),
  remaining: z.number(),
  status: tolerant(CUSTOMER_CREDIT_STATUSES),
  createdAt: z.string(),
});

/** Một số tiền phải trả khách của đơn (BE `CustomerPayable`). `choice` null = chưa chọn, coi như hoàn (TT-11). */
export const customerPayableDtoSchema = z.object({
  payableId: z.string(),
  orderId: z.string(),
  orderNumber: z.string(),
  sourceKind: tolerant(PAYABLE_SOURCE_KINDS),
  sourceLabel: tolerant(PAYABLE_SOURCE_LABELS).nullish(),
  sourceId: z.string().nullish(),
  /** P8 §L2: FAILURE_TERMINATION, FEE_CANCELLED — ca giao thất bại của số này (để mở ca). */
  failureCaseId: z.string().nullish(),
  amount: z.number(),
  choice: z.enum(PAYABLE_CHOICES).nullish().catch(null),
  choiceSource: z.string().nullish(),
  chosenAt: z.string().nullish(),
  /** Chỉ màn nhân viên; null ở `/refunds/orders/{id}` (BE không đọc tên ở đó). */
  chosenByName: z.string().nullish(),
  creditId: z.string().nullish(),
  creditCode: z.string().nullish(),
  creditedAmount: z.number().nullish(),
  /** Huỷ bớt đã huỷ số này — chỉ bớt huỷ trước 14/12/2026 (GT-43: bớt là cuối cùng). */
  cancelled: z.boolean(),
  createdAt: z.string().nullish(),
  /** BE tính: choice ≠ CREDIT, không huỷ, đơn còn phải hoàn > 0. */
  canChooseCredit: z.boolean(),
  version: z.number().int(),
});

/** Bốn số của phần hoàn (BR-39, docs 15 §5.2) — chung cho `OrderPayables` và `OrderRefundResponse`. */
const refundFigures = {
  /** "Phải hoàn": tổng số phải trả khách còn hiệu lực (mọi nguồn). */
  refundable: z.number(),
  /** "Đã hoàn". */
  refunded: z.number(),
  /** "Đã chuyển thành khoản trừ" (trừ phần khách đổi ý chuyển lại thành hoàn); vắng = BE trước P8 → 0. */
  credited: z.number().nullish(),
  /** "Còn phải hoàn" = phải hoàn − đã hoàn − đã chuyển thành khoản trừ, ≥ 0. */
  remaining: z.number(),
};

/** `GET /orders/{orderId}/payables` và câu trả lời của `POST …/payables/{id}/choice`. */
export const orderPayablesDtoSchema = z.object({
  orderId: z.string(),
  orderNumber: z.string(),
  currency: z.string(),
  ...refundFigures,
  payables: z.array(customerPayableDtoSchema),
  credits: z.array(creditSummaryDtoSchema),
});

export const creditUseDtoSchema = z.object({
  receiptId: z.string(),
  receiptStatus: tolerant(RECEIPT_API_STATUSES),
  installmentId: z.string(),
  orderId: z.string(),
  orderNumber: z.string(),
  contractNumber: z.string().nullish(),
  installmentSeq: z.number().int(),
  installmentName: z.string().nullish(),
  amount: z.number(),
  recordedAt: z.string(),
  voidedAt: z.string().nullish(),
});

/** BE `CustomerCredit` (`GET /customer-credits`, `/{id}`); `uses` chỉ có ở chi tiết. */
export const customerCreditDtoSchema = z.object({
  creditId: z.string(),
  code: z.string(),
  customerId: z.string(),
  customerName: z.string().nullish(),
  customerCode: z.string().nullish(),
  sourceOrderId: z.string(),
  sourceOrderNumber: z.string(),
  sourceKind: tolerant(PAYABLE_SOURCE_KINDS),
  /** Ở danh sách BE gửi loại nguồn thay cho nhãn; ở chi tiết là loại lần tính / REDUCTION / FAILURE_TERMINATION / FEE_CANCELLED. */
  sourceLabel: tolerant(PAYABLE_SOURCE_LABELS).nullish(),
  payableId: z.string().nullish(),
  currency: z.string(),
  amount: z.number(),
  usedAmount: z.number(),
  refundedAmount: z.number(),
  remaining: z.number(),
  status: tolerant(CUSTOMER_CREDIT_STATUSES),
  createdAt: z.string(),
  createdByName: z.string().nullish(),
  refundedAt: z.string().nullish(),
  refundedByName: z.string().nullish(),
  uses: z.array(creditUseDtoSchema).nullish(),
  version: z.number().int(),
});
export const customerCreditPageDtoSchema = bePageSchema(customerCreditDtoSchema);

/** `GET /customer-credits/summary?customerId=` — tổng còn lại (hồ sơ khách, chỉ xem). */
export const customerCreditTotalsDtoSchema = z.object({
  customerId: z.string(),
  currency: z.string(),
  openCount: z.number().int(),
  remaining: z.number(),
});
