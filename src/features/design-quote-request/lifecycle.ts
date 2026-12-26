/**
 * Hành động trên một yêu cầu báo giá — JSX chỉ vẽ mô tả này (feature-architecture "action gating"). Quyền ở client chỉ
 * để ẩn / tắt nút; BE kiểm lại.
 */

import {
  CHAT_PERMISSIONS,
  DESIGN_QUOTE_REQUEST_LABELS as COPY,
  DESIGN_QUOTE_REQUEST_PERMISSIONS,
  PRICING_REQUEST_PERMISSIONS,
} from "@/constants";
import { QUOTE_MERGE_STATE_LABELS } from "@/constants/labels-quote-amendment";

import { quoteDesignsApproved } from "@/lib/domain/quote-design-approval";

import type { DesignStatus } from "@/constants";
import type { PermissionCode } from "@/lib/auth";
import type { ProjectQuoteRequest } from "./types";

export type QuoteRequestActionId = "open-chat" | "create-quote" | "close";

export interface QuoteRequestAction {
  id: QuoteRequestActionId;
  label: string;
  enabled: boolean;
  /** Lý do tắt — hiện cạnh nút. */
  hint?: string;
}

const BLOCKED_BY_STATUS: Partial<Record<DesignStatus, string>> = {
  SALES_REVIEW: COPY.blockedPending,
  PENDING_REVIEW: COPY.blockedPending,
  DRAFT: COPY.blockedDraft,
  ARCHIVED: COPY.blockedArchived,
};

/**
 * Lý do chưa lập báo giá được, hoặc `null` khi đủ điều kiện. Xét từng dòng của yêu cầu: có ít nhất một dòng, mọi thiết kế
 * đã duyệt (APPROVED) và có SKU riêng — cùng điều kiện BE kiểm khi lập (BR-25.2; thiếu → 409 DESIGN_NOT_APPROVED).
 */
export function quoteBlocker(row: ProjectQuoteRequest): string | null {
  // Flow audit 2026-12-03 §4.4: yêu cầu gộp đang chờ được gộp / từ chối ở báo giá nó nhắm tới, không lập báo giá riêng
  // (BE 409 `DESIGN_QUOTE_REQUEST_CLOSED`, reason MERGE_PENDING).
  if (row.merge?.state === "PENDING") return QUOTE_MERGE_STATE_LABELS.createQuoteBlocked;
  if (row.lines.length === 0) return COPY.blockedEmpty;
  for (const line of row.lines) {
    const blocked = BLOCKED_BY_STATUS[line.designStatus];
    if (blocked) return blocked;
  }
  if (!quoteDesignsApproved(row)) return COPY.blockedPending;
  return row.lines.every((line) => line.customerSku) ? null : COPY.blockedNoSku;
}

/**
 * `ownerBlocked`: BR-S12 / KE-HOACH §10.2 (chế độ chặt) — khách có Sale phụ trách khác thì "Lập báo giá" chỉ cho người phụ
 * trách, người lo thay, Sales Manager; câu lý do do `salesOwnerAccessOf` lập. Khách chưa có chủ: Sale nào cũng lập được.
 * UI-only — Backend phải re-check (409 CUSTOMER_OWNED_BY_OTHER_SALES).
 */
export function quoteRequestActions(
  row: ProjectQuoteRequest,
  can: (permission: PermissionCode) => boolean,
  ownerBlocked: string | null = null,
): QuoteRequestAction[] {
  const actions: QuoteRequestAction[] = [];
  const open = row.status === "OPEN";
  if (can(CHAT_PERMISSIONS.read))
    actions.push({ id: "open-chat", label: COPY.openChat, enabled: true });
  // "Chốt yêu cầu" (HOP-DONG-API §2.5) thay "Lập báo giá": Sale chốt số thùng, địa chỉ, đợt rồi chuyển Điều phối; báo
  // giá lập sau khi Kế toán có giá. Đã chốt → mở yêu cầu xin giá đó.
  if (row.pricingRequest && can(PRICING_REQUEST_PERMISSIONS.read))
    actions.push({
      id: "create-quote",
      label: COPY.openPricingRequest(row.pricingRequest.requestNumber),
      enabled: true,
    });
  else if (open && can(PRICING_REQUEST_PERMISSIONS.create)) {
    const blocker = ownerBlocked ?? quoteBlocker(row);
    actions.push({
      id: "create-quote",
      label: COPY.createQuote,
      enabled: blocker === null,
      hint: blocker ?? undefined,
    });
  }
  if (open && can(DESIGN_QUOTE_REQUEST_PERMISSIONS.update)) {
    // Flow audit 2026-12-03 round 2 Q4: closing a request whose merge ask is still PENDING would drop the ask silently
    // (the target quote stays CHANGES_REQUESTED) — BE answers 409; Sales declines the merge with a reason instead.
    const mergePending = row.merge?.state === "PENDING";
    actions.push({
      id: "close",
      label: COPY.close,
      enabled: !mergePending,
      hint: mergePending ? QUOTE_MERGE_STATE_LABELS.closeBlocked : undefined,
    });
  }
  return actions;
}

/** Tên của dòng (dự án) — ghép vào tên truy cập của nút để mỗi dòng nói nút của ai (BO-UX-11). */
export function quoteRequestName(row: ProjectQuoteRequest): string {
  return row.projectName;
}

/**
 * Nút chính của dòng (BO-UX-10, L-2): "Lập báo giá" khi lập được; chưa lập được (hoặc thiếu quyền tạo) → "Mở chat"
 * để hỏi khách; không có cả hai → hành động đầu tiên còn lại. Mọi hành động khác vào menu `…`.
 */
export function primaryQuoteRequestAction(
  actions: readonly QuoteRequestAction[],
): QuoteRequestAction | undefined {
  const create = actions.find((action) => action.id === "create-quote");
  if (create?.enabled) return create;
  return actions.find((action) => action.id === "open-chat") ?? actions[0];
}
