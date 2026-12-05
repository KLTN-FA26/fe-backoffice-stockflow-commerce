/** Chat — query key factory (api-conventions §2.2). */

import type { InboxParams } from "./api";
import type { InternalRequestParams } from "./api-requests";

export const chatKeys = {
  all: ["chat"] as const,
  /** Gốc của mọi trang hộp thư (mọi bộ lọc) — sự kiện hàng đợi tải lại đúng nhánh này. */
  inboxes: () => [...chatKeys.all, "inbox"] as const,
  inbox: (params: InboxParams) => [...chatKeys.inboxes(), params] as const,
  /** Every conversation of one customer (the inbox's opened customer row), under the inbox root so it refreshes too. */
  customerInbox: (customerId: string) => [...chatKeys.inboxes(), "customer", customerId] as const,
  conversation: (id: string) => [...chatKeys.all, "conversation", id] as const,
  messages: (id: string) => [...chatKeys.all, "conversation", id, "messages"] as const,
  older: (id: string) => [...chatKeys.messages(id), "older"] as const,
  gap: (id: string) => [...chatKeys.messages(id), "gap"] as const,
  /** Chat by deal §5: the thread read through one deal (or `DESIGN`), under `messages(id)` so its refreshes reach it. */
  dealPages: (id: string) => [...chatKeys.messages(id), "deal"] as const,
  dealMessages: (id: string, deal: string) => [...chatKeys.dealPages(id), deal] as const,
  dealOlder: (id: string, deal: string) => [...chatKeys.dealMessages(id, deal), "older"] as const,
  dealGap: (id: string, deal: string) => [...chatKeys.dealMessages(id, deal), "gap"] as const,
  /** Chat by deal §6: the conversation's deals (filter row + dossier). */
  deals: (id: string) => [...chatKeys.all, "conversation", id, "deals"] as const,
  overview: (customerId: string) => [...chatKeys.all, "overview", customerId] as const,
  transfer: (installmentId: string) => [...chatKeys.all, "transfer", installmentId] as const,
  staff: (q: string, conversationId = "") => [...chatKeys.all, "staff", q, conversationId] as const,
  agents: () => [...chatKeys.all, "agents"] as const,
  search: (q: string, page: number) => [...chatKeys.all, "search", q, page] as const,
  unread: () => [...chatKeys.all, "unread"] as const,
  canned: (q: string, category = "") => [...chatKeys.all, "canned", q, category] as const,
  /** Gốc của mọi truy vấn câu mẫu — mutation tải lại cả danh sách lẫn ô chọn trong hội thoại. */
  cannedAll: () => [...chatKeys.all, "canned"] as const,
  agentsReport: (from: string, to: string) => [...chatKeys.all, "agents-report", from, to] as const,
  attachmentLink: (conversationId: string, attachmentId: string) =>
    [...chatKeys.all, "attachment", conversationId, attachmentId] as const,
  // CHAT-HOP-DONG §4.4
  counts: () => [...chatKeys.all, "counts"] as const,
  events: (id: string) => [...chatKeys.all, "conversation", id, "events"] as const,
  conversationRequests: (id: string) =>
    [...chatKeys.all, "conversation", id, "internal-requests"] as const,
  supervisors: () => [...chatKeys.all, "supervisors"] as const,
  consultees: (q: string) => [...chatKeys.all, "consultees", q] as const,
  documents: (customerId: string, kind: string, q: string) =>
    [...chatKeys.all, "documents", customerId, kind, q] as const,
  /** The consultee side (`/chat/internal-requests`): its own root so answering refreshes both sides. */
  requests: () => [...chatKeys.all, "internal-requests"] as const,
  requestList: (params: InternalRequestParams) => [...chatKeys.requests(), "list", params] as const,
  request: (id: string) => [...chatKeys.requests(), "detail", id] as const,
};
