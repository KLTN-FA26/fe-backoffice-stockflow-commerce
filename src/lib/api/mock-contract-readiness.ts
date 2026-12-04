/**
 * Mock của `GET /orders/{orderId}/contract/send-readiness` (kế hoạch 2 §A; BE PR #622 `SalesContractService.sendReadiness`).
 * Đúng thứ tự và đúng mã của BE `SendBlocker`:
 * NOT_YOUR_CUSTOMER → SUPPLEMENT_OPEN → MERGE_ASK_PENDING → (hợp đồng) NOT_DRAFT, CREDIT_REVIEW_PENDING,
 * TERMS_REVIEW_PENDING | TERMS_REVIEW_REQUIRED → (nội dung) ORDER_NOT_DRAFT, CONTENT_STALE, WINDOW_MISSING / WINDOW_PAST →
 * CUSTOMER_NOT_ACTIVE → CREDIT_NOT_APPROVED. Hợp đồng bị khoá (không còn nháp / chờ kế toán / chờ duyệt điều khoản) thì
 * phần của hợp đồng chỉ còn lý do khoá. `field` / `params` rỗng thì bỏ hẳn (Jackson `non_null`). Chỉ đọc.
 */

import { SALES_OWNER_PERMISSIONS } from "@/constants/sales-owner";

import { chatCaller } from "./mock-chat-store";
import { mockCreditPending } from "./mock-contract-credit";
import { contractEsignState, hasNonstandardTerms } from "./mock-contract-esign";
import { creditApproved } from "./mock-contract-store";
import { findMockCustomer } from "./mock-customer-store";
import { contractMismatchesOf } from "./mock-order-amendments";
import { pendingMergeAskCount } from "./mock-quote-amendment-store";
import { liveSupplementOfOrder } from "./mock-quote-supplement";
import { activeCoverOf } from "./mock-routes-sales-work";
import { ownerView } from "./mock-routes-sales-owner";

import type { Wf02Order } from "./mock-contract-orders";
import type { MockContract } from "./mock-contract-store";

export interface MockReadinessReason {
  code: string;
  field?: string;
  message: string;
  params?: Record<string, unknown>;
}

const reason = (
  code: string,
  message: string,
  field?: string,
  params?: Record<string, unknown>,
): MockReadinessReason => ({
  code,
  ...(field ? { field } : {}),
  message,
  ...(params && Object.keys(params).length > 0 ? { params } : {}),
});

/** 14 BR-25 (BE `ownership.mayActFor`): người phụ trách, người lo thay, hoặc người được đổi người phụ trách. */
async function notYourCustomer(customerId: string): Promise<boolean> {
  const actor = await chatCaller();
  if (!actor) return false;
  const owner = await ownerView(customerId);
  if (!owner?.salesOwnerId) return false;
  const cover = await activeCoverOf(owner.salesOwnerId);
  return (
    actor.id !== owner.salesOwnerId &&
    actor.id !== cover?.userId &&
    !actor.can(SALES_OWNER_PERMISSIONS.update)
  );
}

/** BE `SalesContract.contentBlockers`: đơn không còn nháp → chỉ lý do đó; lệch đơn; cửa sổ giao thiếu / đã qua. */
function contentReasons(
  contract: MockContract,
  order: Wf02Order,
  today: string,
): MockReadinessReason[] {
  if (order.status !== "DRAFT")
    return [
      reason("ORDER_NOT_DRAFT", `Đơn ${order.orderNumber} đang ở trạng thái ${order.status}.`),
    ];
  const reasons = contractMismatchesOf(contract, order).map((mismatch) =>
    mismatch === "PLAN_TOTAL_MISMATCH"
      ? reason("CONTENT_STALE", "Lịch thanh toán không khớp tổng đơn.", "paymentPlan", {
          reason: mismatch,
        })
      : reason("CONTENT_STALE", "Lịch giao không khớp số thùng của đơn.", "deliverySchedule", {
          reason: mismatch,
        }),
  );
  for (const batch of contract.schedule) {
    const field = `deliverySchedule[${batch.seq - 1}].windowStart`;
    if (batch.windowStart === null || batch.windowEnd === null)
      reasons.push(
        reason("WINDOW_MISSING", `Đợt giao ${batch.seq}: chưa có ngày giao.`, field, {
          batch: batch.seq,
        }),
      );
    else if (batch.windowStart < today)
      reasons.push(
        reason("WINDOW_PAST", `Đợt giao ${batch.seq}: ngày giao đã qua.`, field, {
          batch: batch.seq,
        }),
      );
  }
  return reasons;
}

/** BE `SalesContract.sendBlockers`: khoá → chỉ lý do khoá; không thì cả phần nội dung. */
function contractReasons(
  contract: MockContract,
  order: Wf02Order,
  today: string,
): MockReadinessReason[] {
  const reasons: MockReadinessReason[] = [];
  const { termsReview } = contractEsignState(contract);
  if (contract.status !== "DRAFT")
    reasons.push(
      reason(
        "NOT_DRAFT",
        `Hợp đồng ${contract.contractNumber} đang ở trạng thái ${contract.status}.`,
      ),
    );
  if (mockCreditPending(contract))
    reasons.push(reason("CREDIT_REVIEW_PENDING", "Hợp đồng đang chờ kế toán duyệt công nợ."));
  if (termsReview === "PENDING")
    reasons.push(reason("TERMS_REVIEW_PENDING", "Hợp đồng đang chờ duyệt điều khoản."));
  else if (hasNonstandardTerms(contract) && termsReview !== "APPROVED")
    reasons.push(reason("TERMS_REVIEW_REQUIRED", "Cần duyệt điều khoản trước khi gửi."));
  if (reasons.some((entry) => entry.code !== "TERMS_REVIEW_REQUIRED")) return reasons;
  return [...reasons, ...contentReasons(contract, order, today)];
}

/** Danh sách lý do chưa gửi được, theo đúng thứ tự BE hỏi khi gửi. */
export async function readinessReasonsOf(
  order: Wf02Order,
  contract: MockContract,
  today: string,
): Promise<MockReadinessReason[]> {
  const reasons: MockReadinessReason[] = [];
  if (await notYourCustomer(order.customerId))
    reasons.push(reason("NOT_YOUR_CUSTOMER", "Khách do Sale khác phụ trách."));
  const supplement = liveSupplementOfOrder(order.orderId);
  if (supplement)
    reasons.push(
      reason("SUPPLEMENT_OPEN", `Báo giá bổ sung ${supplement.quoteNumber} đang mở.`, undefined, {
        quoteNumber: supplement.quoteNumber,
      }),
    );
  const asks = pendingMergeAskCount(order.sourceQuoteId ?? "");
  if (asks > 0)
    reasons.push(
      reason("MERGE_ASK_PENDING", "Khách đang xin gộp thêm hàng.", undefined, {
        count: asks,
        quoteNumber: order.sourceQuoteNumber ?? "",
      }),
    );
  reasons.push(...contractReasons(contract, order, today));
  const customer = findMockCustomer(order.customerId);
  if (customer && customer.status !== "ACTIVE")
    reasons.push(reason("CUSTOMER_NOT_ACTIVE", "Khách không còn hoạt động."));
  if (
    contract.plan.some((i) => i.milestone === "AFTER_DELIVERY") &&
    !creditApproved(order.customerId)
  )
    reasons.push(reason("CREDIT_NOT_APPROVED", "Khách chưa có hạn mức công nợ."));
  return reasons;
}
