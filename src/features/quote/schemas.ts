import { z } from "zod";

import { QUOTE_API_STATUSES } from "@/constants";

import { bePageSchema } from "@/lib/api/page-schema";
import { omittedOrNull } from "@/lib/validation/primitives";

import { quoteFreightFields } from "./quote-freight-schemas";
import { shippingFeeDetailSchema } from "./quote-pricing-schemas";
import {
  priceCheckDtoSchema,
  priceReviewDtoSchema,
  requoteBelowFloorLineSchema,
  requoteOpenedCostRequestSchema,
  requotedFromDtoSchema,
} from "./quote-costing-schemas";
import {
  quoteFeeDtoSchema,
  quoteLineDtoSchema,
  quoteTransitionDtoSchema,
  totalsDtoSchema,
} from "./quote-line-dto-schemas";
import { quoteProjectFields, quoteRowProjectFields } from "./quote-project-schemas";
export {
  tierDtoSchema,
  totalsDtoSchema,
  quoteLineDtoSchema,
  quoteFeeDtoSchema,
  quoteTransitionDtoSchema,
} from "./quote-line-dto-schemas";
export {
  plateFeeCheckDtoSchema,
  priceApprovalBodySchema,
  priceCheckDtoSchema,
  priceCheckLineDtoSchema,
  priceCheckLineRequestSchema,
  priceCheckRequestSchema,
  priceCheckResponseSchema,
  priceCheckTierDtoSchema,
  priceCheckTierRequestSchema,
  priceCheckTierResponseSchema,
  priceCheckVerdictSchema,
  priceReviewDtoSchema,
  priceReviewMakingDtoSchema,
  priceReviewMarginLineDtoSchema,
  priceReviewMarginPlateFeeDtoSchema,
  priceReviewMarginsDtoSchema,
  priceZoneSchema,
  requoteBelowFloorLineSchema,
  requoteOpenedCostRequestSchema,
  requoteRequestSchema,
  requotedFromDtoSchema,
} from "./quote-costing-schemas";

/**
 * #286: BE kèm tên / mã khách bên cạnh `customerId` (null bị bỏ khỏi JSON) — màn hình hiện tên, không tra
 * `GET /customers/{id}` mỗi dòng. Thiếu thì đọc lùi về mã, rồi nhãn trung tính.
 */
const customerNames = {
  customerName: omittedOrNull(z.string()),
  customerCode: omittedOrNull(z.string()),
};

export const quoteDtoSchema = z.object({
  id: z.string(),
  quoteNumber: z.string(),
  customerId: z.string(),
  ...customerNames,
  status: z.enum(QUOTE_API_STATUSES),
  revision: z.number().int(),
  validUntil: z.string(),
  terms: omittedOrNull(z.string()),
  requestedDeliveryDate: omittedOrNull(z.string()),
  /**
   * QF (HOP-DONG-API-2 §C1): planned delivery batches (1..20) and the delivery province (code and name, or neither).
   */
  plannedDeliveryBatches: omittedOrNull(z.number().int()),
  deliveryProvinceCode: omittedOrNull(z.string()),
  deliveryProvinceName: omittedOrNull(z.string()),
  ...quoteFreightFields,
  /** Pricing plan 2026-12-03 §2: the shipping fee by distance behind SHIPPING_FEE (as sent, or the draft's newest run). */
  shippingFeeDetail: omittedOrNull(shippingFeeDetailSchema),
  ...quoteProjectFields,
  /** Báo giá cũ trước rescope (theo cái): chỉ xem. */
  legacy: z.boolean().default(false),
  /**
   * F2 (owner 03/12/2026): the customer's quote request this quote was drawn from — its lines carry the designs the
   * customer fixed, so the form locks their SKU. The BE does not send it today (BE-API flow-audit: "F2: no BE change");
   * `source-request.ts` finds the request instead. Read when present.
   */
  sourceRequestId: omittedOrNull(z.string()),
  lines: z.array(quoteLineDtoSchema),
  fees: z.array(quoteFeeDtoSchema).default([]),
  priced: z.boolean(),
  proposed: omittedOrNull(totalsDtoSchema),
  accepted: omittedOrNull(totalsDtoSchema),
  proposedTotal: omittedOrNull(z.number()),
  acceptedTotal: omittedOrNull(z.number()),
  sentAt: omittedOrNull(z.string()),
  sentBy: omittedOrNull(z.string()),
  /** #286: tên người gửi / người trả lời (nhân viên, hoặc tài khoản khách) kèm id. */
  sentByName: omittedOrNull(z.string()),
  respondedAt: omittedOrNull(z.string()),
  respondedBy: omittedOrNull(z.string()),
  respondedByName: omittedOrNull(z.string()),
  customerFeedback: omittedOrNull(z.string()),
  cancellationReason: omittedOrNull(z.string()),
  convertedOrder: omittedOrNull(
    z.object({
      orderId: z.string(),
      orderNumber: z.string(),
      status: z.string(),
      total: z.number(),
    }),
  ),
  convertedAt: omittedOrNull(z.string()),
  history: z.array(quoteTransitionDtoSchema).default([]),
  createdAt: z.string(),
  createdBy: omittedOrNull(z.string()),
  createdByName: omittedOrNull(z.string()),
  version: z.number().int(),
  /** 14 BR-10: bản nháp đang chờ Quản lý kinh doanh duyệt giá (vẫn `DRAFT`, khoá sửa / gửi). */
  priceReviewPending: z.boolean().default(false),
  priceReview: omittedOrNull(priceReviewDtoSchema),
  priceCheck: omittedOrNull(priceCheckDtoSchema),
  /** B3.1: the quote or order this draft was drawn up again from; null on a fresh quote. */
  requotedFrom: omittedOrNull(requotedFromDtoSchema),
});

/**
 * BE `RequoteResponse` (`POST /quotes/requotes`): the new DRAFT, the cost requests opened for SKUs with no valid cost,
 * the carried-over prices now below the floor, and whether this was a replay of the same `requestId`.
 */
export const requoteResponseSchema = z.object({
  quote: quoteDtoSchema,
  openedCostRequests: z.array(requoteOpenedCostRequestSchema).default([]),
  belowFloorLines: z.array(requoteBelowFloorLineSchema).default([]),
  replayed: z.boolean().default(false),
});

/** Dòng danh sách — BE `QuoteRowResponse` (không có điều khoản thanh toán). */
export const quoteRowDtoSchema = z.object({
  kind: z.string().default("STANDARD"),
  baseQuoteId: omittedOrNull(z.string()),
  id: z.string(),
  quoteNumber: z.string(),
  customerId: z.string(),
  ...customerNames,
  status: z.enum(QUOTE_API_STATUSES),
  revision: z.number().int(),
  validUntil: z.string(),
  sentAt: omittedOrNull(z.string()),
  convertedOrderId: omittedOrNull(z.string()),
  /** #286: số đơn đã tạo từ báo giá — cột "Đơn đã tạo" hiện số đơn thay cho link chung. */
  convertedOrderNumber: omittedOrNull(z.string()),
  createdAt: z.string(),
  version: z.number().int(),
  /**
   * R5-2 (BE round 5, có thể chưa có): tổng có VAT — đã chấp nhận / đã lên đơn thì số chấp nhận, còn lại số đề xuất;
   * null (bị bỏ khỏi JSON) khi chưa đủ giá. Cùng `lineCount`, `firstItemName` (tên thiết kế dòng 1, không có thì SKU).
   */
  total: omittedOrNull(z.number()),
  lineCount: omittedOrNull(z.number().int()),
  firstItemName: omittedOrNull(z.string()),
  /** 14 BR-10: nháp đang chờ duyệt giá. */
  priceReviewPending: z.boolean().default(false),
  /** Q7 (BE `QuoteRowResponse.pendingMergeAskCount`): merge asks blocking a DRAFT's send / price approval; 0 otherwise. */
  pendingMergeAskCount: z.number().int().default(0),
  ...quoteRowProjectFields,
});

export const quotePageDtoSchema = bePageSchema(quoteRowDtoSchema);

/**
 * BE `QuoteStatusCountsResponse` (`GET /quotes/status-counts`, audit bo-06, BE PR #497): số báo giá theo trạng thái dưới
 * cùng bộ lọc của danh sách — số trên tab là độ dài danh sách nó mở. `byStatus` đọc lỏng (khoá trạng thái mới không vỡ).
 */
export const quoteStatusCountsDtoSchema = z.object({
  byStatus: z.record(z.string(), z.number()),
  total: z.number(),
  priceReviewPending: z.number().default(0),
});

/**
 * SKU riêng của khách — BE `CustomerSkuResponse` (`GET /customer-skus?customerId=`). BE #491: id là `id` (trước
 * `variantId`), `sourceVariantId` là quy cách gốc.
 */
export const customerSkuDtoSchema = z.object({
  id: z.string(),
  sourceVariantId: omittedOrNull(z.string()),
  productId: z.string(),
  sku: z.string(),
  name: omittedOrNull(z.string()),
  ownerCustomerId: z.string(),
  designSnapshotId: omittedOrNull(z.string()),
  sourceSku: omittedOrNull(z.string()),
  /** `ACTIVE`, `BLOCKED` hoặc `OBSOLETE` — chỉ `ACTIVE` được báo giá (14 BR-04). */
  status: z.string(),
  /** R5-4 (optional until the BE ships it): lets the editor preview cups and tax before the first save (BO-UX-16). */
  unitsPerCarton: omittedOrNull(z.number().int()),
  taxRate: omittedOrNull(z.number()),
});

export const customerSkuListDtoSchema = z.array(customerSkuDtoSchema);

/**
 * Phần của BE `CreditPositionResponse` (`GET /orders/credit-position/{customerId}`, `customer-credit-profiles:READ`) mà
 * khung tóm tắt của form báo giá hiện (rà UI WF-02 bo-10): hạn mức, dư nợ phần trả sau giao, còn dùng được, quá hạn.
 * Jackson non_null: hạn mức / còn dùng vắng khi khách không được bán trả sau.
 */
export const quoteCreditPositionSchema = z.object({
  creditLimit: omittedOrNull(z.number()),
  exposure: z.number(),
  availableCredit: omittedOrNull(z.number()),
  hasOverdue: z.boolean(),
  overdueAmount: omittedOrNull(z.number()),
});
