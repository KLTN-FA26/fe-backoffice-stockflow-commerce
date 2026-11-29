"use client";

import {
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";

import { CHAT_CONVERSATION_STATUSES, CHAT_INBOX_SCOPES, CHAT_PERMISSIONS } from "@/constants";
import { useCan } from "@/lib/auth";
import { useMyPermissions } from "@/lib/auth/me-permissions";

import type { ChatConversationStatus, ChatInboxScope } from "@/constants";
import type { InboxParams } from "../api";

/** Cờ URL `unread=1` / `awaitingReply=1` (liên kết "Việc của bạn", §E2) — nhận cả `true`. */
const FLAG_ON = new Set(["1", "true"]);

const FILTERS = {
  scope: parseAsStringLiteral(CHAT_INBOX_SCOPES),
  // Tên cờ của BE (C-1), để liên kết từ ô việc của người giám sát (`?overdue=true`, `?unassigned=true`) mở đúng phạm vi
  mine: parseAsBoolean,
  unassigned: parseAsBoolean,
  overdue: parseAsBoolean,
  status: parseAsStringLiteral(CHAT_CONVERSATION_STATUSES),
  unread: parseAsString,
  awaitingReply: parseAsString,
  customerId: parseAsString,
  page: parseAsInteger.withDefault(1),
};

const FLAG_SCOPES = ["mine", "unassigned", "overdue"] as const;

/**
 * Bộ lọc hộp thư trên URL (nuqs) — HOP-DONG-API-1 §E3, §C-C C-1:
 * - "Tất cả" chỉ với `chat-supervision:READ`; người khác mặc định "Của tôi" và `?scope=all` bị đổi thành "Của tôi" (BE
 *   cũng chỉ trả hội thoại họ đọc được — đây chỉ là cách trình bày). UI-only, BE kiểm lại.
 * - `?scope=` thắng; vắng thì đọc cờ BE `mine` / `unassigned` / `overdue` = true.
 * - `unread=1` → BE `unread=true`; `status`, `customerId` gửi nguyên văn.
 * - `awaitingReply=1` (ô "Khách đang chờ trả lời") → BE `awaitingReply=true`, là phạm vi riêng của BE (được giao hoặc
 *   khách mình lo hôm nay): không ghi phạm vi thì không gửi cờ phạm vi nào — để danh sách gửi đúng tham số ô việc đếm.
 * - `?customerId=` ("Mở chat" từ màn khác, §E6) mà không ghi phạm vi → không gửi cờ phạm vi: Sale đọc mọi hội thoại của
 *   khách mình phụ trách / lo thay (QUYET-DINH A3/B4) kể cả hội thoại ở hàng chờ hay giao đồng nghiệp, và BE chỉ trả
 *   hội thoại người gọi đọc được (§C-C). Không nút phạm vi nào sáng; bấm "Của tôi" thì ghi rõ `scope=mine`.
 * Chưa biết quyền (đang tải) → `ready=false`: hộp thư chưa gọi BE, khỏi gọi với phạm vi sai rồi gọi lại.
 */
export function useInboxFilters() {
  const { isSuccess: ready } = useMyPermissions();
  const supervises = useCan(CHAT_PERMISSIONS.superviseRead);
  const [url, setUrl] = useQueryStates(FILTERS);
  const scopes: readonly ChatInboxScope[] = supervises
    ? CHAT_INBOX_SCOPES
    : CHAT_INBOX_SCOPES.filter((scope) => scope !== "all");
  const defaultScope: ChatInboxScope = supervises ? "all" : "mine";
  const requested = url.scope ?? FLAG_SCOPES.find((flag) => url[flag] === true) ?? null;
  const customerId = url.customerId || null;
  const awaitingReply = url.awaitingReply !== null && FLAG_ON.has(url.awaitingReply);
  const fallbackScope: ChatInboxScope =
    (customerId || awaitingReply) && !requested ? "all" : defaultScope;
  const scope: ChatInboxScope = requested && scopes.includes(requested) ? requested : fallbackScope;
  const unread = url.unread !== null && FLAG_ON.has(url.unread);
  const status = url.status;
  const page = url.page;

  const params: InboxParams = {
    scope,
    status: status ? [status] : undefined,
    unread: unread || undefined,
    awaitingReply: awaitingReply || undefined,
    customerId: customerId ?? undefined,
    page: Math.max(0, page - 1),
  };
  const noFlags = { mine: null, unassigned: null, overdue: null };

  return {
    ready,
    scopes,
    scope,
    status,
    unread,
    awaitingReply,
    customerId,
    page,
    params,
    filtered: scope !== defaultScope || !!status || unread || awaitingReply || !!customerId,
    // Đang lọc theo khách / khách chờ trả lời: ghi rõ cả phạm vi mặc định, không thì vắng `scope` lại thành "không cờ"
    setScope: (value: ChatInboxScope) =>
      void setUrl({
        ...noFlags,
        scope: value === defaultScope && !customerId && !awaitingReply ? null : value,
        page: 1,
      }),
    setStatus: (value: ChatConversationStatus | null) => void setUrl({ status: value, page: 1 }),
    setUnread: (on: boolean) => void setUrl({ unread: on ? "1" : null, page: 1 }),
    clearCustomer: () => void setUrl({ customerId: null, page: 1 }),
    clearAwaitingReply: () => void setUrl({ awaitingReply: null, page: 1 }),
    setPage: (next: number) => void setUrl({ page: next }),
    reset: () =>
      void setUrl({
        ...noFlags,
        scope: null,
        status: null,
        unread: null,
        awaitingReply: null,
        customerId: null,
        page: 1,
      }),
  };
}

export type InboxFiltersState = ReturnType<typeof useInboxFilters>;
