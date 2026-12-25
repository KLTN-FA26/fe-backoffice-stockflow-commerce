/** Chat — selector thuần: đọc payload thẻ (JSON tự do) thành giá trị đã narrow. */

import {
  CHAT_VARIANT_CONTEXT_STATUS_LABELS,
  DESIGN_QUOTE_REQUEST_LABELS,
  DESIGN_STATUS_LABELS,
  QUOTE_STATUS_LABELS,
  SALES_CONTRACT_STATUS_LABELS,
} from "@/constants";
import { CHAT_OPEN_LABELS } from "@/constants/labels-chat-actions";
import { REPORT_ORDER_STATUS_TO_FE } from "@/constants/reporting";
import { quoteDesignsApproved } from "@/lib/domain/quote-design-approval";
import { statusLabelVi } from "@/lib/status-map";

import type { ChatCard, ChatConversation, ChatMessage } from "./schemas";

const str = (value: unknown): string | null => (typeof value === "string" && value ? value : null);
const num = (value: unknown): number | null => (typeof value === "number" ? value : null);

/**
 * BE 201 on opening a conversation that already exists (`messageNotSent`): why the message typed was not posted, or null
 * when it was (or none was typed). `NOT_ASSIGNEE`: someone else answers that customer (pricing round 2 item 8).
 */
export function messageNotSentText(
  opened: Pick<ChatConversation, "messageNotSent" | "assignedAgentName">,
): string | null {
  if (!opened.messageNotSent) return null;
  return opened.messageNotSent === "NOT_ASSIGNEE"
    ? CHAT_OPEN_LABELS.notSentNotAssignee(opened.assignedAgentName ?? null)
    : CHAT_OPEN_LABELS.notSentOther;
}

export interface QuoteRequestView {
  scope: "DESIGN" | "PROJECT";
  title: string | null;
  /** DESIGN: `requestStatus`; PROJECT: `status` (BE đặt tên khác nhau). */
  requestStatus: string | null;
  designStatus: string | null;
  returnReason: string | null;
  cartons: number | null;
  desiredDeliveryDate: string | null;
  /** Kế hoạch 2 §C: các ngày khách muốn giao; vắng → []. */
  desiredDeliveryDates: string[];
  quoteId: string | null;
  quoteNumber: string | null;
  /** The customer's quote request the card stands for (`payload.requestId`): "Chốt yêu cầu" opens the confirm screen on it. */
  requestId: string | null;
  /** HOP-DONG-API §6.9: the pricing request confirmed from it, once there is one. */
  pricingRequestId: string | null;
  pricingRequestNumber: string | null;
  lines: {
    designName: string | null;
    cartons: number | null;
    designStatus: string | null;
    returnReason: string | null;
  }[];
  /** Project request (BE #451): "Đã duyệt x/y"; `null` when the card does not say. */
  approvedCount: number | null;
  lineCount: number | null;
  /** Why Sales closed it without a quote (BE #451), which the customer reads too. */
  closeReason: string | null;
}

export function quoteRequestView(card: ChatCard): QuoteRequestView {
  const p = card.payload ?? {};
  const project = p.scope === "PROJECT";
  const lines = Array.isArray(p.lines) ? (p.lines as Record<string, unknown>[]) : [];
  return {
    scope: project ? "PROJECT" : "DESIGN",
    title: str(project ? p.projectName : p.designName),
    requestStatus: str(project ? p.status : p.requestStatus),
    designStatus: str(p.designStatus),
    returnReason: str(p.returnReason),
    cartons: num(p.cartons),
    desiredDeliveryDate: str(p.desiredDeliveryDate),
    desiredDeliveryDates: Array.isArray(p.desiredDeliveryDates)
      ? p.desiredDeliveryDates.filter((day): day is string => typeof day === "string")
      : [],
    quoteId: str(p.quoteId),
    quoteNumber: str(p.quoteNumber),
    requestId: str(p.requestId),
    pricingRequestId: str(p.pricingRequestId),
    pricingRequestNumber: str(p.pricingRequestNumber),
    lines: lines.map((line) => ({
      designName: str(line.designName),
      cartons: num(line.cartons),
      designStatus: str(line.designStatus),
      returnReason: str(line.returnReason),
    })),
    approvedCount: project ? num(p.approvedCount) : null,
    lineCount: project ? (num(p.lineCount) ?? lines.length) : null,
    closeReason: str(p.closeReason),
  };
}

/**
 * Thẻ có `scope = "DESIGN"` là yêu cầu báo giá từng bản — đã bỏ (BE PR #560): BE đã đóng các yêu cầu đó, bấm "Lập báo
 * giá" thì nhận 409 `DESIGN_QUOTE_REQUEST_CLOSED`. Chỉ thẻ yêu cầu dự án còn lập báo giá được.
 */
export const isLegacyDesignQuoteRequest = (view: QuoteRequestView): boolean =>
  view.scope === "DESIGN";

/** The request's merge ask is still waiting (`payload.merge.state` PENDING): it is answered on the target quote. */
const mergePending = (card: ChatCard): boolean => {
  const merge = card.payload?.merge;
  return (
    typeof merge === "object" &&
    merge !== null &&
    (merge as { state?: unknown }).state === "PENDING"
  );
};

/**
 * "Chốt yêu cầu" trên thẻ: theo `card.staffActions` của BE (`CONFIRM_REQUEST`, HOP-DONG-API §6.9 — chỉ là điều hướng tới
 * màn chốt yêu cầu xin giá, không có hành động phía server; `CREATE_QUOTE` đã bỏ), trừ thẻ yêu cầu từng bản cũ, thẻ khách
 * đang xin gộp vào một báo giá (merge PENDING) và thẻ không nói yêu cầu nào.
 */
export function offersConfirmRequest(card: ChatCard): boolean {
  const view = quoteRequestView(card);
  return (
    !isLegacyDesignQuoteRequest(view) &&
    !mergePending(card) &&
    !!view.requestId &&
    card.staffActions.includes("CONFIRM_REQUEST")
  );
}

/**
 * Vì sao thẻ yêu cầu báo giá dự án chưa chốt được (không có `CONFIRM_REQUEST`): còn thiết kế chưa duyệt. `null` khi
 * không có lý do liên quan tới thiết kế, và cho thẻ yêu cầu từng bản cũ (không bao giờ lập báo giá được nữa).
 */
export function designWaitNote(view: QuoteRequestView): string | null {
  if (isLegacyDesignQuoteRequest(view)) return null;
  return quoteDesignsApproved(view) ? null : DESIGN_QUOTE_REQUEST_LABELS.blockedPending;
}

/** Nhãn trạng thái thiết kế — một nguồn ở `constants/labels-design` (gồm `SALES_REVIEW`). */
export { DESIGN_STATUS_LABELS };

const PROJECT_STATUS_LABELS: Readonly<Record<string, string>> = {
  ACTIVE: "Đang mở",
  ARCHIVED: "Đã đóng",
};

/**
 * Trạng thái của một chứng từ ngữ cảnh (`ConversationContext.status`, mã BE thô như `APPROVED`, `DRAFT`) → nhãn tiếng
 * Việt theo loại chứng từ (WF-02 audit: chip từng hiện thô). Mã lạ giữ nguyên.
 */
export function contextStatusLabel(kind: string, status: string): string {
  const byKind: Readonly<Record<string, string>> | undefined =
    kind === "DESIGN"
      ? DESIGN_STATUS_LABELS
      : kind === "DESIGN_PROJECT"
        ? PROJECT_STATUS_LABELS
        : kind === "QUOTE"
          ? QUOTE_STATUS_LABELS
          : kind === "CONTRACT"
            ? SALES_CONTRACT_STATUS_LABELS
            : kind === "VARIANT"
              ? CHAT_VARIANT_CONTEXT_STATUS_LABELS
              : undefined;
  if (byKind?.[status]) return byKind[status];
  if (kind === "ORDER") {
    const fe = (REPORT_ORDER_STATUS_TO_FE as Readonly<Record<string, string>>)[status];
    if (fe) return statusLabelVi(fe, "order") ?? fe;
  }
  return statusLabelVi(status) ?? status;
}

export function payloadText(card: ChatCard, key: string): string | null {
  return str(card.payload?.[key]);
}

export function payloadNumber(card: ChatCard, key: string): number | null {
  return num(card.payload?.[key]);
}

/** Tin theo thứ tự thời gian (seq tăng dần). */
export function chronological(messages: readonly ChatMessage[]): ChatMessage[] {
  return [...messages].sort((a, b) => a.seq - b.seq);
}

/** Trang tin mới nhất (poll) + các trang cũ đã tải: khử trùng theo `seq`, sắp theo thời gian. */
export function mergeMessages(
  latest: readonly ChatMessage[],
  olderPages: readonly (readonly ChatMessage[])[],
): ChatMessage[] {
  const bySeq = new Map<number, ChatMessage>();
  for (const page of olderPages) for (const message of page) bySeq.set(message.seq, message);
  // Trang mới nhất thắng khi trùng: nó được tải lại liên tục nên tin sửa / xoá luôn mới hơn.
  for (const message of latest) bySeq.set(message.seq, message);
  return chronological([...bySeq.values()]);
}

/** Có chỗ hở giữa hai `seq` liền nhau (seq của hội thoại liên tục) → thiếu tin giữa trang cũ và trang mới nhất. */
export function hasMessageGap(messages: readonly Pick<ChatMessage, "seq">[]): boolean {
  return messages.some((message, i) => i > 0 && message.seq - (messages[i - 1]?.seq ?? 0) > 1);
}

/** Cách đáy dưới ngưỡng này (px) vẫn coi là đang ở cuối — tin mới tự kéo xuống. */
export const STICK_TO_BOTTOM_THRESHOLD = 48;

export function shouldStickToBottom(box: {
  scrollHeight: number;
  scrollTop: number;
  clientHeight: number;
}): boolean {
  return box.scrollHeight - box.scrollTop - box.clientHeight < STICK_TO_BOTTOM_THRESHOLD;
}

/** 16 BR-07: ghi chú nội bộ (visibility STAFF) — vẽ nền vàng, ghi rõ "Khách không thấy". */
export function isInternalNote(message: Pick<ChatMessage, "kind" | "visibility">): boolean {
  return message.kind === "INTERNAL_NOTE" || message.visibility === "STAFF";
}
