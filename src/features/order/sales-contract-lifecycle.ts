import { SALES_CONTRACT_PERMISSIONS, SALES_CONTRACT_SIGNED_STATUSES } from "@/constants";

import type { SalesContract } from "./sales-contract-schemas";
import type { Order } from "./types";
import type { PermissionCode } from "@/lib/auth/me-permissions";

export type ContractAction =
  "create" | "edit" | "send" | "sign" | "cancel" | "preview" | "withdraw-review";

export const CONTRACT_TRANSITIONS = {
  DRAFT: ["SENT", "CANCELLED"],
  // HOP-DONG-API.md Lifecycle (2026-11-28).
  SENT: ["DRAFT", "CUSTOMER_SIGNED", "SIGNED", "CANCELLED"],
  CUSTOMER_SIGNED: ["SIGNED", "CANCELLED"],
  // LIQUIDATED: đơn kết thúc mà không giao được gì, đã xong tiền (Q-6, BE-06)
  SIGNED: ["COMPLETED", "LIQUIDATED"],
  COMPLETED: [],
  LIQUIDATED: [],
  CANCELLED: [],
  UNKNOWN: [],
} as const satisfies Record<SalesContract["status"], readonly SalesContract["status"][]>;

/**
 * 15 BR-11 (BE PR #486): nháp đang chờ Kế toán duyệt tín dụng (`creditReview = PENDING`) — BE trả 409
 * CONTRACT_CREDIT_REVIEW_PENDING cho sửa / gửi lại / gợi ý lịch → bỏ "edit", "send"; Sale có "withdraw-review" để rút
 * về sửa. Huỷ hợp đồng và xem PDF nháp không bị BE chặn nên giữ.
 */
export function allowedContractActions(
  contract:
    | (Pick<SalesContract, "status"> & Partial<Pick<SalesContract, "creditReview" | "termsReview">>)
    | null,
  orderStatus: Order["status"],
  can: (code: PermissionCode) => boolean,
): ContractAction[] {
  const status = contract?.status ?? null;
  const actions: ContractAction[] = [];
  if (
    (status === null || status === "CANCELLED") &&
    orderStatus === "Draft" &&
    can(SALES_CONTRACT_PERMISSIONS.create)
  )
    actions.push("create");
  const termsPending = status === "DRAFT" && contract?.termsReview === "PENDING";
  const reviewPending = status === "DRAFT" && contract?.creditReview === "PENDING";
  if (status === "DRAFT" && can(SALES_CONTRACT_PERMISSIONS.update))
    actions.push(
      ...(termsPending
        ? []
        : reviewPending
          ? (["withdraw-review"] as const)
          : (["edit", "send"] as const)),
      "cancel",
    );
  if (status === "DRAFT") actions.push("preview");
  if (status === "SENT" && can(SALES_CONTRACT_PERMISSIONS.approve)) actions.push("sign");
  if ((status === "SENT" || status === "CUSTOMER_SIGNED") && can(SALES_CONTRACT_PERMISSIONS.update))
    actions.push("cancel");
  return actions;
}

/**
 * BR-S12 (KE-HOACH sales-owner, chế độ chặt): lập / sửa / gửi / huỷ hợp đồng chỉ người phụ trách khách, người lo thay và
 * Sales Manager làm được trên khách có chủ. Ghi nhận đã ký, xem PDF, rút duyệt tín dụng: không đổi. Backend phải re-check
 * (409 CUSTOMER_OWNED_BY_OTHER_SALES).
 */
export const OWNER_GATED_CONTRACT_ACTIONS: readonly ContractAction[] = [
  "create",
  "edit",
  "send",
  "cancel",
];

export function isOwnerGatedContractAction(action: ContractAction): boolean {
  return OWNER_GATED_CONTRACT_ACTIONS.includes(action);
}

/** Đơn không còn giao / thu gì thêm — BE `ContractPaperService.ended` (COMPLETED, CANCELLED, CLOSED, REFUNDED, PARTIALLY_REFUNDED). */
const CONTRACT_ENDED_ORDER_STATUSES: readonly Order["status"][] = [
  "Completed",
  "Cancelled",
  "Closed",
  "Refunded",
  "Partially Refunded",
];

/**
 * Giấy tờ sau ký (BE `feat/business-documents`, endpoints #1, #2): phụ lục chỉ khi BE báo `appendixAvailable` (đã ký và
 * có đợt giao đang hiệu lực khác cửa sổ đã ký — đúng điều kiện GET …/appendix trả 200); biên bản thanh lý khi đã ký VÀ
 * hợp đồng đã kết thúc (Hoàn tất / Thanh lý) hoặc đơn đã kết thúc. BE còn từ chối khi số "Còn lại" khác 0 (owner
 * 2026-11-23, `details.reason` NOT_SETTLED) — FE không tính lại, hiện câu lỗi có số tiền. Quyền `sales-contracts:READ` do
 * nút kiểm. UI-only — Backend re-check.
 */
export function contractPapers(
  contract: Pick<SalesContract, "status" | "appendixAvailable">,
  orderStatus: Order["status"],
): { appendix: boolean; liquidation: boolean } {
  const signed = (SALES_CONTRACT_SIGNED_STATUSES as readonly string[]).includes(contract.status);
  const ended =
    contract.status === "COMPLETED" ||
    contract.status === "LIQUIDATED" ||
    CONTRACT_ENDED_ORDER_STATUSES.includes(orderStatus);
  return { appendix: signed && contract.appendixAvailable, liquidation: signed && ended };
}
