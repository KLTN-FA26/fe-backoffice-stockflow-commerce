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

/** Cờ URL `unread=1` (liên kết "Việc của bạn", §E2) — nhận cả `true`. */
const UNREAD_ON = new Set(["1", "true"]);

const FILTERS = {
  scope: parseAsStringLiteral(CHAT_INBOX_SCOPES),
  // Tên cờ của BE (C-1), để liên kết từ ô việc của người giám sát (`?overdue=true`, `?unassigned=true`) mở đúng phạm vi
  mine: parseAsBoolean,
  unassigned: parseAsBoolean,
  overdue: parseAsBoolean,
  status: parseAsStringLiteral(CHAT_CONVERSATION_STATUSES),
  unread: parseAsString,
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
  const fallbackScope: ChatInboxScope = customerId && !requested ? "all" : defaultScope;
  const scope: ChatInboxScope = requested && scopes.includes(requested) ? requested : fallbackScope;
  const unread = url.unread !== null && UNREAD_ON.has(url.unread);
  const status = url.status;
  const page = url.page;

  const params: InboxParams = {
    scope,
    status: status ? [status] : undefined,
    unread: unread || undefined,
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
    customerId,
    page,
    params,
    filtered: scope !== defaultScope || !!status || unread || !!customerId,
    // Đang lọc theo khách: ghi rõ cả phạm vi mặc định, không thì vắng `scope` lại thành "mọi hội thoại của khách"
    setScope: (value: ChatInboxScope) =>
      void setUrl({
        ...noFlags,
        scope: value === defaultScope && !customerId ? null : value,
        page: 1,
      }),
    setStatus: (value: ChatConversationStatus | null) => void setUrl({ status: value, page: 1 }),
    setUnread: (on: boolean) => void setUrl({ unread: on ? "1" : null, page: 1 }),
    clearCustomer: () => void setUrl({ customerId: null, page: 1 }),
    setPage: (next: number) => void setUrl({ page: next }),
    reset: () =>
      void setUrl({
        ...noFlags,
        scope: null,
        status: null,
        unread: null,
        customerId: null,
        page: 1,
      }),
  };
}

export type InboxFiltersState = ReturnType<typeof useInboxFilters>;
