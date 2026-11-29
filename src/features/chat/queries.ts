/**
 * Chat — query key + hook. Socket chat nối (FE fix list A.3, `realtime.ts`) → sự kiện cập nhật cache, polling chỉ là
 * lưới an toàn 45 giây; socket rớt hoặc không cấu hình → polling 5 giây như trước. Tab ẩn thì không poll.
 */

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { CHAT_BADGE_POLL_MS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import {
  attachmentLink,
  getConversation,
  getCustomerOverview,
  listConversations,
  listMessages,
  listMessagesSince,
} from "./api";
import {
  getAgentsReport,
  getStaffUnread,
  listAgents,
  listCannedResponses,
  listStaff,
  getTransferInstructions,
  searchMessages,
} from "./api-tools";
import { usePolling } from "./polling";

import type { InboxParams } from "./api";

export const chatKeys = {
  all: ["chat"] as const,
  /** Gốc của mọi trang hộp thư (mọi bộ lọc) — sự kiện hàng đợi tải lại đúng nhánh này. */
  inboxes: () => [...chatKeys.all, "inbox"] as const,
  inbox: (params: InboxParams) => [...chatKeys.inboxes(), params] as const,
  conversation: (id: string) => [...chatKeys.all, "conversation", id] as const,
  messages: (id: string) => [...chatKeys.all, "conversation", id, "messages"] as const,
  older: (id: string) => [...chatKeys.messages(id), "older"] as const,
  gap: (id: string) => [...chatKeys.messages(id), "gap"] as const,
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
};

export function useAgents(enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.agents(),
    queryFn: ({ signal }) => listAgents(signal),
    enabled,
  });
}

/** BE-11 / C-5: ô chọn người được @nhắc — chỉ người đọc được hội thoại này; chỉ gọi khi đang gõ "@". */
export function useStaffSearch(q: string, conversationId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.staff(q, conversationId),
    queryFn: ({ signal }) => listStaff(q, conversationId, signal),
    enabled,
  });
}

/** `q` đã đạt 2–200 ký tự mới gọi (BE trả 400 dưới / trên ngưỡng). */
export function useMessageSearch(q: string, page: number, enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.search(q, page),
    queryFn: ({ signal }) => searchMessages({ q, page }, signal),
    enabled,
  });
}

export function useStaffUnread(enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.unread(),
    queryFn: ({ signal }) => getStaffUnread(signal),
    enabled,
    ...usePolling(CHAT_BADGE_POLL_MS),
  });
}

export function useCannedResponses(q: string, enabled: boolean, category = "") {
  return useQuery({
    queryKey: chatKeys.canned(q, category),
    queryFn: ({ signal }) =>
      listCannedResponses({ q: q || undefined, category: category || undefined }, signal),
    enabled,
  });
}

/** Báo cáo theo Sale cho khoảng ngày; chỉ chạy khi có quyền và khoảng hợp lệ. */
export function useAgentsReport(from: string, to: string, enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.agentsReport(from, to),
    queryFn: ({ signal }) => getAgentsReport({ from, to }, signal),
    enabled,
  });
}

/**
 * Link tải tạm của file đính kèm (`{url, expiresAt}`), dùng làm `src` ảnh xem trước. Link hết hạn → `staleTime` ngắn
 * hơn hạn (trừ 30 giây), không thì tính 4 phút.
 */
export function useAttachmentLink(conversationId: string, attachmentId: string, enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.attachmentLink(conversationId, attachmentId),
    queryFn: () => attachmentLink(conversationId, attachmentId),
    enabled,
    staleTime: (query) => {
      const expires = query.state.data?.expiresAt ? Date.parse(query.state.data.expiresAt) : NaN;
      return Number.isFinite(expires) ? Math.max(0, expires - Date.now() - 30_000) : 4 * 60_000;
    },
  });
}

export function useInbox(params: InboxParams, enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.inbox(params),
    queryFn: ({ signal }) => listConversations(params, signal),
    enabled,
    ...usePolling(),
  });
}

/**
 * 404 của một hội thoại (C-2, QUYET-DINH A2): không có, hoặc người gọi không còn đọc được (khách đã chuyển Sale, hết lo
 * thay, hội thoại đã đóng với người được giao). Hỏi lại chỉ nhận cùng câu trả lời — thôi poll và thôi tải lại khi quay về
 * tab, cho tới khi người dùng mở lại trang.
 */
const lostAccess = (error: unknown) => error instanceof ApiError && error.status === 404;

/** Poll như `usePolling`, nhưng dừng hẳn khi lần đọc cuối của chính query đó là 404. */
function useConversationPolling() {
  const { refetchInterval, refetchIntervalInBackground } = usePolling();
  return {
    refetchInterval: (query: { state: { error: unknown } }) =>
      lostAccess(query.state.error) ? false : refetchInterval,
    refetchIntervalInBackground,
    refetchOnWindowFocus: (query: { state: { error: unknown } }) => !lostAccess(query.state.error),
  } as const;
}

export function useConversation(id: string, enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.conversation(id),
    queryFn: ({ signal }) => getConversation(id, signal),
    enabled,
    ...useConversationPolling(),
  });
}

/**
 * 50 tin mới nhất (BE trả mới nhất trước khi đọc bằng `before`; không truyền = mới nhất). Màn tắt `enabled` khi hội thoại
 * trả 404; tự query cũng thôi poll khi chính nó nhận 404.
 */
export function useMessages(id: string, enabled: boolean) {
  return useQuery({
    queryKey: chatKeys.messages(id),
    queryFn: ({ signal }) => listMessages(id, undefined, signal),
    enabled,
    ...useConversationPolling(),
  });
}

/**
 * Tin cũ hơn trang mới nhất: không poll (tin cũ không đổi), chỉ chạy sau khi người dùng bấm "Tải tin cũ hơn".
 * `anchor` = `nextBefore` của trang mới nhất lúc bấm (đóng băng, để trang mới nhất trôi tiếp không làm lệch);
 * các trang sau theo `nextBefore` của trang trước.
 */
export function useOlderMessages(id: string, anchor: number | null) {
  return useInfiniteQuery({
    queryKey: chatKeys.older(id),
    queryFn: ({ pageParam, signal }) => listMessages(id, pageParam, signal),
    initialPageParam: anchor ?? 0,
    getNextPageParam: (page) => page.nextBefore ?? undefined,
    enabled: anchor !== null,
  });
}

/**
 * Lấp khoảng hở: trang mới nhất (poll) trượt đi khi có tin mới nên tin giữa trang cũ đã tải và cửa sổ mới nhất không
 * nằm ở đâu cả. Đọc ngược lên từ `since` (tin cuối của trang cũ) tới khi chạm cửa sổ mới nhất; chỉ chạy khi `enabled`.
 */
export function useGapMessages(id: string, since: number | null, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: chatKeys.gap(id),
    queryFn: ({ pageParam, signal }) => listMessagesSince(id, pageParam, signal),
    initialPageParam: since ?? 0,
    getNextPageParam: (page) => page.nextSince ?? undefined,
    enabled: since !== null && enabled,
  });
}

/** BO-UX-45: bản xem trước thẻ chuyển khoản của đợt đang chọn. */
export function useTransferInstructions(installmentId: string) {
  return useQuery({
    queryKey: chatKeys.transfer(installmentId),
    queryFn: ({ signal }) => getTransferInstructions(installmentId, signal),
    enabled: !!installmentId,
  });
}

export function useCustomerOverview(customerId: string | undefined) {
  return useQuery({
    queryKey: chatKeys.overview(customerId ?? ""),
    queryFn: ({ signal }) => getCustomerOverview(customerId ?? "", signal),
    enabled: !!customerId,
  });
}
